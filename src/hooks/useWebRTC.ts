"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { io, Socket } from "socket.io-client"
import { cameraManager } from "@/utils/cameraManager"

const ICE_CONFIG: RTCConfiguration = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
        { urls: "stun:stun3.l.google.com:19302" },
        { urls: "stun:stun4.l.google.com:19302" },
        // Public Free TURN Relays for mobile carriers and restrictive Wi-Fi NAT traversal
        {
            urls: "turn:openrelay.metered.ca:80",
            username: "openrelayproject",
            credential: "openrelayproject"
        },
        {
            urls: "turn:openrelay.metered.ca:443",
            username: "openrelayproject",
            credential: "openrelayproject"
        },
        {
            urls: "turn:openrelay.metered.ca:443?transport=tcp",
            username: "openrelayproject",
            credential: "openrelayproject"
        }
    ],
    iceCandidatePoolSize: 10,
}

interface PeerMeta {
    makingOffer: boolean
    ignoreOffer: boolean
    suppressNegotiation: boolean
    iceRestartTimer: ReturnType<typeof setTimeout> | null
    iceRestartAttempts: number
}

function createInitialPeerMeta(): PeerMeta {
    return {
        makingOffer: false,
        ignoreOffer: false,
        suppressNegotiation: false,
        iceRestartTimer: null,
        iceRestartAttempts: 0,
    }
}

function isPeerClosed(pc: RTCPeerConnection): boolean {
    return pc.connectionState === "closed" || pc.signalingState === "closed"
}

export const useWebRTC = (roomId: string, userId: string) => {
    const [localStream, setLocalStream] = useState<MediaStream | null>(null)
    const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({})
    const [isScreenSharing, setIsScreenSharing] = useState(false)
    const [screenShareUserId, setScreenShareUserId] = useState<string | null>(null)
    const [socket, setSocket] = useState<Socket | null>(null)
    const socketRef = useRef<Socket | null>(null)
    const peersRef = useRef<Record<string, RTCPeerConnection>>({})
    const peerMetaRef = useRef<Record<string, PeerMeta>>({})
    const localStreamRef = useRef<MediaStream | null>(null)
    const sessionReadyRef = useRef(false)
    const hasJoinedRoomRef = useRef(false)
    const pendingCandidates = useRef<Record<string, RTCIceCandidateInit[]>>({})

    const getPeerMeta = useCallback((peerId: string): PeerMeta => {
        if (!peerMetaRef.current[peerId]) {
            peerMetaRef.current[peerId] = createInitialPeerMeta()
        }
        return peerMetaRef.current[peerId]
    }, [])

    const clearIceRestartTimer = useCallback((peerId: string) => {
        const meta = peerMetaRef.current[peerId]
        if (meta?.iceRestartTimer) {
            clearTimeout(meta.iceRestartTimer)
            meta.iceRestartTimer = null
        }
    }, [])

    const attachLocalTracks = useCallback((pc: RTCPeerConnection) => {
        const stream = localStreamRef.current
        if (!stream) return
        stream.getTracks().forEach(track => {
            const alreadySending = pc.getSenders().some(s => s.track?.id === track.id)
            if (alreadySending) return
            const matchingTransceiver = pc.getTransceivers().find(
                t => t.sender?.track?.kind === track.kind || t.receiver?.track?.kind === track.kind
            )
            if (matchingTransceiver?.sender) {
                if (matchingTransceiver.direction === "recvonly" || matchingTransceiver.direction === "inactive") {
                    matchingTransceiver.direction = "sendrecv"
                }
                matchingTransceiver.sender.replaceTrack(track).catch(() => {})
            } else {
                try {
                    pc.addTrack(track, stream)
                } catch (e) {
                    console.warn("[WebRTC] Track already added to peer:", e)
                }
            }
        })
    }, [])

    // Helper to replace video track across all active WebRTC peers
    const replaceVideoTrackOnAllPeers = useCallback(async (track?: MediaStreamTrack) => {
        if (!track) return
        for (const [peerId, pc] of Object.entries(peersRef.current)) {
            if (pc.connectionState === "closed" || pc.signalingState === "closed") continue
            try {
                const videoSender =
                    pc.getSenders().find(s => s.track?.kind === "video") ||
                    pc.getTransceivers().find(t => t.receiver?.track?.kind === "video")?.sender
                if (videoSender) {
                    await videoSender.replaceTrack(track)
                } else if (localStreamRef.current) {
                    pc.addTrack(track, localStreamRef.current)
                }
            } catch (err) {
                console.warn(`[WebRTC] Failed to replace video track for peer ${peerId}:`, err)
            }
        }
    }, [])

    // Helper to replace audio track across all active WebRTC peers
    const replaceAudioTrackOnAllPeers = useCallback(async (track?: MediaStreamTrack) => {
        if (!track) return
        for (const [peerId, pc] of Object.entries(peersRef.current)) {
            if (pc.connectionState === "closed" || pc.signalingState === "closed") continue
            try {
                const audioSender =
                    pc.getSenders().find(s => s.track?.kind === "audio") ||
                    pc.getTransceivers().find(t => t.receiver?.track?.kind === "audio")?.sender
                if (audioSender) {
                    await audioSender.replaceTrack(track)
                } else if (localStreamRef.current) {
                    pc.addTrack(track, localStreamRef.current)
                }
            } catch (err) {
                console.warn(`[WebRTC] Failed to replace audio track for peer ${peerId}:`, err)
            }
        }
    }, [])

    const sendOffer = useCallback(async (
        targetUserId: string,
        pc: RTCPeerConnection,
        sock: Socket,
        options: { iceRestart?: boolean } = {}
    ) => {
        const meta = getPeerMeta(targetUserId)
        if (!sock.connected || isPeerClosed(pc)) {
            return
        }
        if (meta.makingOffer || pc.signalingState !== "stable") {
            return
        }

        try {
            meta.makingOffer = true
            if (options.iceRestart) {
                pc.restartIce?.()
            }
            const offer = await pc.createOffer({
                iceRestart: Boolean(options.iceRestart),
                offerToReceiveAudio: true,
                offerToReceiveVideo: true,
            })
            if (pc.signalingState !== "stable" || isPeerClosed(pc)) {
                return
            }
            await pc.setLocalDescription(offer)
            if (sock.connected) {
                sock.emit("offer", pc.localDescription ?? offer, roomId, targetUserId, userId)
            }
        } catch (err) {
            console.error(`[WebRTC] Error sending offer to ${targetUserId}:`, err)
        } finally {
            meta.makingOffer = false
        }
    }, [getPeerMeta, roomId, userId])

    const scheduleIceRestart = useCallback((
        targetUserId: string,
        pc: RTCPeerConnection,
        sock: Socket,
        immediate = false
    ) => {
        const meta = getPeerMeta(targetUserId)
        if (meta.iceRestartTimer) {
            clearTimeout(meta.iceRestartTimer)
            meta.iceRestartTimer = null
        }
        if (pc.connectionState === "closed" || pc.signalingState === "closed" || !sock.connected) {
            return
        }
        if (meta.iceRestartAttempts >= 5) {
            console.warn(`[WebRTC] Max ICE restart attempts reached for ${targetUserId}`)
            return
        }

        const delayMs = immediate
            ? Math.min(meta.iceRestartAttempts * 1000, 4000)
            : 2500

        meta.iceRestartTimer = setTimeout(() => {
            meta.iceRestartTimer = null
            if (peersRef.current[targetUserId] !== pc) return
            if (isPeerClosed(pc) || !sock.connected) return

            const degraded =
                pc.connectionState === "failed" ||
                pc.connectionState === "disconnected" ||
                pc.iceConnectionState === "failed" ||
                pc.iceConnectionState === "disconnected"

            if (!degraded) return

            meta.iceRestartAttempts += 1
            console.log(`[WebRTC] Attempting ICE restart (#${meta.iceRestartAttempts}) for ${targetUserId}`)
            sendOffer(targetUserId, pc, sock, { iceRestart: true })
        }, delayMs)
    }, [getPeerMeta, sendOffer])

    const createPeerConnection = useCallback((
        targetUserId: string,
        sock: Socket,
        attachTracksImmediately = true
    ): RTCPeerConnection => {
        const existing = peersRef.current[targetUserId]
        if (existing && existing.connectionState !== "closed" && existing.signalingState !== "closed") {
            return existing
        }

        if (existing) {
            clearIceRestartTimer(targetUserId)
            delete peersRef.current[targetUserId]
        }

        const pc = new RTCPeerConnection(ICE_CONFIG)
        peersRef.current[targetUserId] = pc
        const meta = getPeerMeta(targetUserId)

        if (attachTracksImmediately) {
            meta.suppressNegotiation = true
            attachLocalTracks(pc)
            setTimeout(() => {
                meta.suppressNegotiation = false
            }, 0)
        }

        // Send ICE candidate to remote peer via Socket.io
        pc.onicecandidate = (event) => {
            if (event.candidate && sock.connected) {
                sock.emit("ice-candidate", event.candidate, roomId, targetUserId, userId)
            }
        }

        // Receive remote audio/video tracks
        pc.ontrack = (event) => {
            console.log(`[WebRTC] Received ${event.track.kind} track from ${targetUserId}`)
            setRemoteStreams(prev => {
                const existingStream = prev[targetUserId]
                if (existingStream) {
                    existingStream.getTracks()
                        .filter(t => t.readyState === "ended")
                        .forEach(t => existingStream.removeTrack(t))
                    if (!existingStream.getTracks().some(t => t.id === event.track.id)) {
                        existingStream.addTrack(event.track)
                    }
                    // Return a new MediaStream instance so React updates child component props and triggers video.srcObject
                    return { ...prev, [targetUserId]: new MediaStream(existingStream.getTracks()) }
                }
                const newStream = event.streams[0]
                    ? new MediaStream(event.streams[0].getTracks())
                    : new MediaStream([event.track])
                return { ...prev, [targetUserId]: newStream }
            })
        }

        pc.onnegotiationneeded = () => {
            if (meta.suppressNegotiation) return
            sendOffer(targetUserId, pc, sock)
        }

        const handleStateEvaluation = () => {
            console.log(
                `[WebRTC] Peer ${targetUserId} state: conn=${pc.connectionState}, ice=${pc.iceConnectionState}`
            )
            if (
                pc.connectionState === "connected" ||
                pc.iceConnectionState === "connected" ||
                pc.iceConnectionState === "completed"
            ) {
                clearIceRestartTimer(targetUserId)
                meta.iceRestartAttempts = 0
                return
            }

            if (pc.connectionState === "closed") {
                clearIceRestartTimer(targetUserId)
                return
            }

            if (pc.connectionState === "failed" || pc.iceConnectionState === "failed") {
                scheduleIceRestart(targetUserId, pc, sock, true)
                return
            }

            if (pc.connectionState === "disconnected" || pc.iceConnectionState === "disconnected") {
                scheduleIceRestart(targetUserId, pc, sock, false)
            }
        }

        pc.onconnectionstatechange = handleStateEvaluation
        pc.oniceconnectionstatechange = handleStateEvaluation

        return pc
    }, [attachLocalTracks, clearIceRestartTimer, getPeerMeta, roomId, scheduleIceRestart, sendOffer, userId])

    useEffect(() => {
        let isMounted = true
        sessionReadyRef.current = false
        hasJoinedRoomRef.current = false

        const socket = io({
            reconnection: true,
            reconnectionAttempts: Infinity,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
        })
        socketRef.current = socket
        setSocket(socket)

        const emitJoinRoom = () => {
            if (!isMounted || !sessionReadyRef.current || !socket.connected) return
            const displayName = (typeof window !== "undefined" ? sessionStorage.getItem("meet-display-name") : null) || "Guest"
            const isReconnect = hasJoinedRoomRef.current
            hasJoinedRoomRef.current = true
            socket.emit("join-room", roomId, userId, displayName)

            if (isReconnect) {
                // Verify all peer connections after Socket.IO reconnects; recover any stalled ICE links
                for (const [peerId, pc] of Object.entries(peersRef.current)) {
                    if (
                        pc.connectionState === "disconnected" ||
                        pc.connectionState === "failed" ||
                        pc.iceConnectionState === "disconnected" ||
                        pc.iceConnectionState === "failed"
                    ) {
                        const meta = getPeerMeta(peerId)
                        meta.iceRestartAttempts = 0
                        scheduleIceRestart(peerId, pc, socket, true)
                    }
                }
            }
        }

        socket.on("connect", emitJoinRoom)

        // Ensure camera & microphone are active BEFORE joining room so tracks are attached to the initial offer/answer
        const startSession = async () => {
            let stream: MediaStream | null = null
            const isCompanion = typeof window !== "undefined" && sessionStorage.getItem("meet-companion-mode") === "true"

            if (isCompanion) {
                stream = new MediaStream()
            } else {
                try {
                    stream = await cameraManager.getStream()
                } catch (err) {
                    console.warn("[WebRTC] Direct camera access error, creating fallback stream:", err)
                    stream = new MediaStream()
                }
            }

            if (!isMounted) return
            localStreamRef.current = stream
            setLocalStream(stream)
            sessionReadyRef.current = true

            // Emit join-room once local stream & socket are both ready
            emitJoinRoom()
        }

        startSession()

        // When a new remote user connects: We are the caller, initiate Offer
        socket.on("user-connected", async (newUserId: string) => {
            if (newUserId === userId) return
            const existing = peersRef.current[newUserId]
            const alreadyActive = existing && existing.connectionState !== "closed" && existing.signalingState !== "closed"
            console.log(`[WebRTC] User connected: ${newUserId}, creating offer (iceRestart=${Boolean(alreadyActive)})...`)

            const pc = createPeerConnection(newUserId, socket)
            attachLocalTracks(pc)
            const meta = getPeerMeta(newUserId)
            meta.iceRestartAttempts = 0
            await sendOffer(newUserId, pc, socket, { iceRestart: Boolean(alreadyActive) })
        })

        // When an existing participant reconnects over a new Socket.IO connection
        socket.on("peer-reconnected", async (reconnectedUserId: string) => {
            if (reconnectedUserId === userId) return
            const existing = peersRef.current[reconnectedUserId]
            const isHealthy =
                existing &&
                existing.connectionState === "connected" &&
                (existing.iceConnectionState === "connected" || existing.iceConnectionState === "completed")

            console.log(`[WebRTC] Peer reconnected: ${reconnectedUserId} (healthy=${Boolean(isHealthy)})`)
            if (!existing || existing.connectionState === "closed" || existing.signalingState === "closed") {
                const pc = createPeerConnection(reconnectedUserId, socket)
                attachLocalTracks(pc)
                await sendOffer(reconnectedUserId, pc, socket)
                return
            }

            if (!isHealthy) {
                const meta = getPeerMeta(reconnectedUserId)
                meta.iceRestartAttempts = 0
                await sendOffer(reconnectedUserId, existing, socket, { iceRestart: true })
            }
        })

        // When receiving an offer: We are the callee, create Answer (with Perfect Negotiation glare guard)
        socket.on("offer", async (offer: RTCSessionDescriptionInit, targetId: string, senderId: string) => {
            if (targetId !== userId) return
            console.log(`[WebRTC] Received offer from ${senderId}`)

            try {
                const pc = createPeerConnection(senderId, socket, false)
                const meta = getPeerMeta(senderId)
                const polite = userId < senderId

                const offerCollision =
                    offer.type === "offer" &&
                    (meta.makingOffer || pc.signalingState !== "stable")

                meta.ignoreOffer = !polite && offerCollision
                if (meta.ignoreOffer) {
                    console.warn(`[WebRTC] Impolite peer ignoring colliding offer from ${senderId}`)
                    return
                }

                meta.suppressNegotiation = true
                attachLocalTracks(pc)
                await pc.setRemoteDescription(new RTCSessionDescription(offer))

                // Apply any queued candidates
                if (pendingCandidates.current[senderId]) {
                    for (const cand of pendingCandidates.current[senderId]) {
                        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(console.warn)
                    }
                    delete pendingCandidates.current[senderId]
                }

                const answer = await pc.createAnswer()
                await pc.setLocalDescription(answer)
                setTimeout(() => {
                    meta.suppressNegotiation = false
                }, 0)
                socket.emit("answer", pc.localDescription ?? answer, roomId, senderId, userId)
            } catch (err) {
                const meta = getPeerMeta(senderId)
                meta.suppressNegotiation = false
                console.error("[WebRTC] Error answering offer:", err)
            }
        })

        // When receiving an answer
        socket.on("answer", async (answer: RTCSessionDescriptionInit, targetId: string, senderId: string) => {
            if (targetId !== userId) return
            console.log(`[WebRTC] Received answer from ${senderId}`)

            try {
                const pc = peersRef.current[senderId]
                if (pc && pc.signalingState === "have-local-offer") {
                    await pc.setRemoteDescription(new RTCSessionDescription(answer))

                    // Apply any queued candidates
                    if (pendingCandidates.current[senderId]) {
                        for (const cand of pendingCandidates.current[senderId]) {
                            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(console.warn)
                        }
                        delete pendingCandidates.current[senderId]
                    }
                }
            } catch (err) {
                console.error("[WebRTC] Error setting remote answer:", err)
            }
        })

        // When receiving ICE candidate
        socket.on("ice-candidate", async (candidate: RTCIceCandidateInit, targetId: string, senderId: string) => {
            if (targetId !== userId) return

            try {
                const pc = peersRef.current[senderId]
                if (pc && pc.remoteDescription && pc.remoteDescription.type) {
                    await pc.addIceCandidate(new RTCIceCandidate(candidate))
                } else {
                    // Queue candidate until remote description is set
                    if (!pendingCandidates.current[senderId]) {
                        pendingCandidates.current[senderId] = []
                    }
                    pendingCandidates.current[senderId].push(candidate)
                }
            } catch (err) {
                const meta = peerMetaRef.current[senderId]
                if (!meta?.ignoreOffer) {
                    console.warn("[WebRTC] Error adding ICE candidate:", err)
                }
            }
        })

        // User disconnected (only emitted by server after confirmed disconnection)
        socket.on("user-disconnected", (leftUserId: string) => {
            console.log(`[WebRTC] User disconnected: ${leftUserId}`)
            clearIceRestartTimer(leftUserId)
            delete peerMetaRef.current[leftUserId]
            if (peersRef.current[leftUserId]) {
                peersRef.current[leftUserId].close()
                delete peersRef.current[leftUserId]
            }
            delete pendingCandidates.current[leftUserId]
            setRemoteStreams(prev => {
                const next = { ...prev }
                delete next[leftUserId]
                return next
            })
        })

        // Screen share events
        socket.on("screen-share-started", (senderUserId: string) => {
            setScreenShareUserId(senderUserId)
        })
        socket.on("screen-share-stopped", () => {
            setScreenShareUserId(null)
        })

        return () => {
            isMounted = false
            sessionReadyRef.current = false
            if (socket.connected) {
                socket.emit("leave-room", roomId, userId)
            }
            socket.off("connect", emitJoinRoom)
            socket.disconnect()
            for (const [peerId, pc] of Object.entries(peersRef.current)) {
                clearIceRestartTimer(peerId)
                pc.close()
            }
            peersRef.current = {}
            peerMetaRef.current = {}
            pendingCandidates.current = {}
        }
    }, [attachLocalTracks, clearIceRestartTimer, createPeerConnection, getPeerMeta, roomId, scheduleIceRestart, sendOffer, userId])

    const startScreenShare = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
            const videoTrack = stream.getVideoTracks()[0]
            await replaceVideoTrackOnAllPeers(videoTrack)
            setIsScreenSharing(true)
            if (socketRef.current) socketRef.current.emit("screen-share-started", roomId, userId)

            videoTrack.onended = () => {
                stopScreenShare()
            }
        } catch (e) {
            console.error("Screen share error:", e)
        }
    }, [replaceVideoTrackOnAllPeers, roomId, userId])

    const stopScreenShare = useCallback(async () => {
        if (localStreamRef.current) {
            const videoTrack = localStreamRef.current.getVideoTracks()[0]
            if (videoTrack) {
                await replaceVideoTrackOnAllPeers(videoTrack)
            }
        }
        setIsScreenSharing(false)
        if (socketRef.current) socketRef.current.emit("screen-share-stopped", roomId, userId)
    }, [replaceVideoTrackOnAllPeers, roomId, userId])

    return {
        localStream,
        remoteStreams,
        socket: socket || socketRef.current,
        isScreenSharing,
        screenShareUserId,
        startScreenShare,
        stopScreenShare,
        peersRef,
        replaceVideoTrackOnAllPeers,
        replaceAudioTrackOnAllPeers,
    }
}
