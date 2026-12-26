"use client"

import { use, useState, useEffect, useRef, useCallback } from "react"
import { useWebRTC } from "@/hooks/useWebRTC"
import { useScamDetection } from "@/hooks/useScamDetection"
import { useVoiceAnalysis } from "@/hooks/useVoiceAnalysis"
import { useDeepfakeDetection } from "@/hooks/useDeepfakeDetection"
import { useAudioDeepfakeDetection } from "@/hooks/useAudioDeepfakeDetection"
import { useDireDetection } from "@/hooks/useDireDetection"
import { useLinkDetection } from "@/hooks/useLinkDetection"
import { useQRScanner } from "@/hooks/useQRScanner"
import { useChat } from "@/hooks/useChat"
import { useReactions } from "@/hooks/useReactions"
import { useCaptions } from "@/hooks/useCaptions"
// ── 2025/2026 Modern AI Hooks ────────────────────────────────────────────────
import { useMediaPipeFace } from "@/hooks/useMediaPipeFace"
import { useGazeTracking } from "@/hooks/useGazeTracking"
import { useObjectDetection } from "@/hooks/useObjectDetection"
import { useSentimentAnalysis } from "@/hooks/useSentimentAnalysis"
import { useStressVoiceDetection } from "@/hooks/useStressVoiceDetection"
import { useLSTMBehavior } from "@/hooks/useLSTMBehavior"
// ── NEW: Advanced AI Research Features (2025/2026) ────────────────────────────
import { useWhisperTranscription } from "@/hooks/useWhisperTranscription"
import { useSileroVAD } from "@/hooks/useSileroVAD"
import { useEngagementScore } from "@/hooks/useEngagementScore"
import { cameraManager } from "@/utils/cameraManager"
import { generateVTT, generateMarkdownNotes, GlobalCaption } from "@/utils/transcriptionPipeline"
// ── Components ───────────────────────────────────────────────────────────────
import VideoPlayer from "@/components/VideoPlayer"
import NotificationManager from "@/components/NotificationManager"
import ScamDetectionPanel from "@/components/ScamDetectionPanel"
import FraudNetworkGraph, { FraudGraph } from "@/components/FraudNetworkGraph"
import ChatPanel from "@/components/ChatPanel"
import ParticipantsPanel from "@/components/ParticipantsPanel"
import GlobalHostDashboard from "@/components/GlobalHostDashboard"
import ReactionsBar from "@/components/ReactionsBar"
import SettingsModal from "@/components/SettingsModal"
import MeetingInfoModal from "@/components/MeetingInfoModal"
import Whiteboard from "@/components/Whiteboard"
import PollsPanel from "@/components/PollsPanel"
import QnAPanel from "@/components/QnAPanel"
import BreakoutRoomsPanel from "@/components/BreakoutRoomsPanel"
import MeetingSummaryModal from "@/components/MeetingSummaryModal"
import EngagementPanel from "@/components/EngagementPanel"
import ModeSelectionScreen from "@/components/ModeSelectionScreen"
import ClassroomDashboard from "@/components/ClassroomDashboard"
import InterviewerDashboard from "@/components/InterviewerDashboard"
import InvigilatorDashboard from "@/components/InvigilatorDashboard"
import ExamStudentView from "@/components/ExamStudentView"
import AdvancedGraphicsCanvas from "@/components/AdvancedGraphicsCanvas"
import { useClassroomSession } from "@/hooks/useClassroomSession"
import { useInterviewSession } from "@/hooks/useInterviewSession"
import { useExamSession } from "@/hooks/useExamSession"
import { useActiveSpeaker } from "@/hooks/useActiveSpeaker"
import { useNetworkQuality } from "@/hooks/useNetworkQuality"
import { useNoiseCancellation } from "@/hooks/useNoiseCancellation"
import { useVirtualBackground } from "@/hooks/useVirtualBackground"
import { useArenaNetwork } from "@/hooks/useArenaNetwork"
import { useAttendanceSystem } from "@/hooks/useAttendanceSystem"
import AttendancePanel from "@/components/AttendancePanel"
import { useAITutorServer } from "@/hooks/useAITutorServer"
import AITutorPanel from "@/components/AITutorPanel"
import { useRouter } from "next/navigation"
import { ErrorBoundary } from "@/components/ErrorBoundary"
import { useNervousSystem } from "@/hooks/useNervousSystem"
import { useOptimalGrid } from "@/hooks/useOptimalGrid"

type SidebarTab = 'scam' | 'notify' | 'graph' | 'chat' | 'participants' | 'polls' | 'breakout' | 'exam' | 'engagement' | 'classroom' | 'interview' | 'exam_panel' | 'attendance' | 'tutor' | 'qna'
type RoomMode = 'office' | 'classroom' | 'interview' | 'exam' | null
type LayoutMode = 'grid' | 'spotlight'

interface Participant {
    userId: string
    displayName: string
    isMuted: boolean
    isVideoOff: boolean
    handRaised: boolean
    isHost: boolean
}

export default function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
    const unwrappedParams = use(params)
    const meetingId = unwrappedParams.id

    const [userId] = useState(() => Math.random().toString(36).substring(2, 11).padEnd(9, "0"))
    const [displayName] = useState(() =>
        (typeof window !== "undefined" ? sessionStorage.getItem("meet-display-name") : null) || "Guest"
    )

    const { localStream, remoteStreams, socket, isScreenSharing, startScreenShare, stopScreenShare, peersRef, replaceVideoTrackOnAllPeers, replaceAudioTrackOnAllPeers } = useWebRTC(meetingId, userId)
    const router = useRouter()

    // Connect to Nervous System Event Bus
    const { broadcast, useListen } = useNervousSystem()
    useListen("AI:CRASHED", (payload) => {
        console.warn(`[MeetingPage] Detected crash in subsystem: ${payload.modelName} - ${payload.error}`)
    })

    // ── New Features State ───────────────────────────────────────────────────
    const [bgMode, setBgMode] = useState<"none" | "blur" | "image">("none")
    const [theme, setTheme] = useState<"dark" | "light">("dark")
    const [noiseReduction, setNoiseReduction] = useState(false)
    const [aiOptimizationEnabled, setAiOptimizationEnabled] = useState(true)
    // ── Feature 2 & 3 state ──────────────────────────────────────────────────
    const [showSummaryModal, setShowSummaryModal] = useState(false)
    const [meetingDurationAtEnd, setMeetingDurationAtEnd] = useState(0)

    // ── Local Stream Pipeline ────────────────────────────────────────────────
    // Feature 3: Silero VAD replaces basic noise gate when available
    const sileroVAD = useSileroVAD(localStream, noiseReduction)
    // Legacy gate is only active when Silero model hasn't loaded yet
    const { processedStream: legacyNoiseStream } = useNoiseCancellation(
        localStream,
        noiseReduction && !sileroVAD.modelReady && !sileroVAD.usingFallback
    )
    const noiseGatedStream = noiseReduction
        ? (sileroVAD.processedStream || legacyNoiseStream)
        : null

    // Pure, simple, hardware-accelerated camera stream (no cropping or fake canvas reprocessing)
    const { outputStream: bgStream } = useVirtualBackground(
        noiseGatedStream || localStream,
        bgMode !== "none",
        bgMode,
        "https://images.unsplash.com/photo-1541701494587-cb58502866ab?q=80&w=1000&auto=format&fit=crop"
    )
    const finalLocalStream = bgStream || noiseGatedStream || localStream

    useEffect(() => {
        if (finalLocalStream && !isScreenSharing) {
            const videoTrack = finalLocalStream.getVideoTracks()[0]
            if (videoTrack) replaceVideoTrackOnAllPeers(videoTrack)
            const audioTrack = finalLocalStream.getAudioTracks()[0]
            if (audioTrack) replaceAudioTrackOnAllPeers(audioTrack)
        }
    }, [finalLocalStream, isScreenSharing, replaceVideoTrackOnAllPeers, replaceAudioTrackOnAllPeers])

    useEffect(() => {
        document.documentElement.setAttribute("data-theme", theme)
    }, [theme])

    // ── Network & Speaker ────────────────────────────────────────────────────
    const networkQualities = useNetworkQuality(peersRef)
    const activeSpeakerId = useActiveSpeaker(peersRef, finalLocalStream, userId)
    // ── Host Detection (Server-Authoritative) ─────────────────────────────────
    // isHost is confirmed by the SERVER via the "host-confirmed" socket event.
    // We seed from sessionStorage only as a UX hint before the socket confirms.
    const [isHost, setIsHost] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false
        return sessionStorage.getItem(`meet-host-${meetingId}`) === 'true'
    })

    useEffect(() => {
        if (!socket) return
        const onHostConfirmed = ({ isHost: confirmedHost }: { isHost: boolean }) => {
            setIsHost(Boolean(confirmedHost))
            try {
                if (confirmedHost) sessionStorage.setItem(`meet-host-${meetingId}`, "true")
                else sessionStorage.removeItem(`meet-host-${meetingId}`)
            } catch {}
        }
        socket.on("host-confirmed", onHostConfirmed)
        return () => { socket.off("host-confirmed", onHostConfirmed) }
    }, [socket, meetingId])

    // ── ARENA: AI-Powered Adaptive Real-time Ensemble Network Architecture ─────
    const { arenaState, congestionProb, isArenaActive } = useArenaNetwork({
        peersRef,
        enabled: aiOptimizationEnabled,
        contextSignals: [],   // populated via engagement data in production
        hostPeerIds: isHost ? new Set([userId]) : new Set()
    })

    // ── UI State ─────────────────────────────────────────────────────────────
    const [isMuted, setIsMuted] = useState(false)
    const [isVideoOff, setIsVideoOff] = useState(false)
    const [pinnedId, setPinnedId] = useState<string | null>(null)
    const [activeSidebarTab, setActiveSidebarTab] = useState<SidebarTab>('scam')
    const [activeMobileSheet, setActiveMobileSheet] = useState<'security' | 'effects' | 'apps' | 'view' | null>(null)
    const [mobilePanelOpen, setMobilePanelOpen] = useState(false)
    const [fraudGraph, setFraudGraph] = useState<FraudGraph>({ nodes: [], edges: [] })
    const [layoutMode] = useState<LayoutMode>('grid')
    const [showSettings, setShowSettings] = useState(false)
    const [showInfo, setShowInfo] = useState(false)
    const [showWhiteboard, setShowWhiteboard] = useState(false)
    const [captionsEnabled, setCaptionsEnabled] = useState(false)
    const [isFullscreen, setIsFullscreen] = useState(false)
    const [roomLocked, setRoomLocked] = useState(false)
    const [participants, setParticipants] = useState<Participant[]>([])
    const [handRaised, setHandRaised] = useState(false)
    const [mounted, setMounted] = useState(false)
    const [meetingStartTime] = useState(Date.now())
    const [elapsed, setElapsed] = useState("0:00")
    const [roomMode, setRoomMode] = useState<RoomMode>(null)
    const [incomingAlert, setIncomingAlert] = useState<{ participantId: string; riskScore: number; triggeredFeatures: string[] } | null>(null)
    const [floatingReactions, setFloatingReactions] = useState<{ id: string; emoji: string; x: number }[]>([])

    // ── Recording ─────────────────────────────────────────────────────────────
    // ── Recording ─────────────────────────────────────────────────────────────
    const [isRecording, setIsRecording] = useState(false)
    const mediaRecorderRef = useRef<MediaRecorder | null>(null)
    const recordedChunksRef = useRef<BlobPart[]>([])
    const recordingStartTimeRef = useRef<number | null>(null)
    const globalTranscriptRef = useRef<GlobalCaption[]>([])

    // ── Local video ref ───────────────────────────────────────────────────────
    const localVideoRef = useRef<HTMLVideoElement>(null)
    const containerRef = useRef<HTMLDivElement>(null)
    const videoGridContainerRef = useRef<HTMLDivElement>(null)
    const gridDimensions = useOptimalGrid(videoGridContainerRef, 1 + Object.keys(remoteStreams).length, 16/9, 12)

    // ── AI Active Defense Option Selector ─────────────────────────────────────
    const [aiOptions, setAiOptions] = useState({
        deepfakeVideo: true,
        deepfakeAudio: true,
        gazeTracking: false,
        facialLandmarks: true,
        voiceStress: false,
        objectDetection: false,
        linkScanner: true,
        keywordSentiment: true,
        behavioral: true,
    })



    // ── Host Detection ────────────────────────────────────────────────────────

    // Also track remote participants' engagement scores (sent by server relay)
    const [remoteEngagements, setRemoteEngagements] = useState<Map<string, {
        userId: string; displayName: string; score: number;
        level: string; trend: string;
        breakdown: { gazeScore: number; faceScore: number; calmScore: number; behaviorScore: number }
    }>>(new Map())
    // Fact-check document generation state
    const [isGeneratingDoc, setIsGeneratingDoc] = useState(false)

    // ── Scam Detection ────────────────────────────────────────────────────────
    const isExam = roomMode === 'exam';
    const isInterview = roomMode === 'interview';
    const isClassroom = roomMode === 'classroom';
    const isOffice = roomMode === 'office';
    const isNullMode = roomMode === null;

    // Fix camera delay: Only load heavy AI models AFTER the camera has successfully initialized
    const isLocalStreamReady = !!localStream;
    const aiReadyToLoad = !isNullMode && isLocalStreamReady;

    const enableScamAI = isOffice && aiReadyToLoad;
    const scam = useScamDetection(userId, enableScamAI)

    // ── ML Optimization per Mode ──────────────────────────────────────────────
    const enableFace = aiReadyToLoad && (isExam || isClassroom || isInterview);
    const enableGaze = aiReadyToLoad && (isClassroom || isInterview || (isOffice && aiOptions.gazeTracking));
    const enableObjects = aiReadyToLoad && isExam;
    const enableSentiment = aiReadyToLoad && (isInterview || (isOffice && aiOptions.keywordSentiment));
    const enableStress = aiReadyToLoad && (isInterview || (isOffice && aiOptions.voiceStress));
    const enableDeepfakeVideo = isLocalStreamReady && aiOptions.deepfakeVideo;
    const enableDeepfakeAudio = isLocalStreamReady && aiOptions.deepfakeAudio;
    const enableLinkScanner = aiReadyToLoad && (isOffice && aiOptions.linkScanner);
    const enableBehavioral = aiReadyToLoad && (isClassroom || isInterview || (isOffice && aiOptions.behavioral));

    // ── 2025/2026 Modern AI Hooks ─────────────────────────────────────────────
    const mediaPipeFace = useMediaPipeFace({
        videoRef: localVideoRef,
        enabled: scam.isEnabled && enableFace,
        updateScore: scam.updateScore,
    })
    const gaze = useGazeTracking({
        faceResult: mediaPipeFace,
        enabled: scam.isEnabled && enableGaze,
    })
    const objectDetection = useObjectDetection({
        videoRef: localVideoRef,
        enabled: scam.isEnabled && enableObjects,
        updateScore: scam.updateScore,
    })
    const sentiment = useSentimentAnalysis({ enabled: scam.isEnabled && enableSentiment })
    const stressVoice = useStressVoiceDetection({
        stream: localStream,
        enabled: scam.isEnabled && enableStress,
        updateScore: scam.updateScore,
    })
    const voice = useVoiceAnalysis({ enabled: scam.isEnabled && enableSentiment, updateScore: scam.updateScore })
    const deepfake = useDeepfakeDetection({ 
        videoRef: localVideoRef, 
        enabled: scam.isEnabled && enableDeepfakeVideo, 
        updateScore: scam.updateScore,
        mediaPipeFace
    })
    const audioDeepfake = useAudioDeepfakeDetection({ localStream, enabled: scam.isEnabled && enableDeepfakeAudio, updateScore: scam.updateScore })
    const dire = useDireDetection({ videoRef: localVideoRef, enabled: scam.isEnabled && enableDeepfakeVideo, updateScore: scam.updateScore })
    const linkScanner = useLinkDetection({ enabled: scam.isEnabled && enableLinkScanner, updateScore: scam.updateScore })
    const [mockChatInput, setMockChatInput] = useState("")
    const qrScanner = useQRScanner({
        videoRef: localVideoRef,
        enabled: scam.isEnabled && enableLinkScanner,
        onQRDetected: (url) => linkScanner.scanMessage(url)
    })

    // ── ML Brain: LSTM Autoencoder (“learn normal”) ─────────────────────────────────
    const lstm = useLSTMBehavior({
        enabled: scam.isEnabled && enableBehavioral,
        gazeDirection: gaze.direction,
        faceCount: mediaPipeFace.faceCount,
        stressLevel: stressVoice.stressLevel,
        objectCount: objectDetection.suspiciousObjects.length,
    })
    // Feed LSTM anomaly score into Bayes engine on every update
    useEffect(() => {
        if (lstm.anomalyScore > 0) scam.updateLSTMAnomaly(lstm.anomalyScore)
    }, [lstm.anomalyScore])

    // ── Feature 1: WebGPU Whisper transcription (replaces browser SpeechRecognition) ─
    const whisper = useWhisperTranscription(localStream, displayName, captionsEnabled)

    // ── Feature 4: Engagement Score (fuses gaze + face + stress + LSTM) ──────────
    const localEngagement = useEngagementScore({
        enabled: scam.isEnabled,
        gazeDirection: gaze.direction,
        faceCount: mediaPipeFace.faceCount,
        stressLevel: stressVoice.stressLevel,
        lstmAnomaly: lstm.anomalyScore,
    })



    // ── Session Modes Hooks ───────────────────────────────────────────────────
    const classroom = useClassroomSession(socket, userId, isHost)
    const interview = useInterviewSession({
        socket, userId, isHost,
        eyeContactScore: gaze.gazeAttentionScore,
        stressLevel: stressVoice.stressLevel,
        isSpeaking: stressVoice.isSpeaking,
        emotions: sentiment.latestResult?.emotions,
        semanticFraudIntent: sentiment.latestResult?.semanticFraudIntent
    })
    const exam = useExamSession(socket, userId, isHost)

    // ── AI Tutor Server (Ollama P2P) ──────────────────────────────────────────
    const tutor = useAITutorServer(socket, isHost)

    // ── Attendance System ─────────────────────────────────────────────────────
    const attendance = useAttendanceSystem({
        socket,
        userId,
        displayName,
        isHost,
        meetingId,
        mode: roomMode ?? undefined,
        faceCount: mediaPipeFace.faceCount,
        blinkRate: mediaPipeFace.blinkRate,
        headYaw: mediaPipeFace.headYaw,
        headPitch: mediaPipeFace.headPitch,
        faceDetected: mediaPipeFace.faceDetected,
    })

    // ── Chat ──────────────────────────────────────────────────────────────────
    const chat = useChat(socket, userId, displayName)

    // ── Reactions ─────────────────────────────────────────────────────────────
    const reactions = useReactions(socket, userId, displayName)

    // ── Captions ─────────────────────────────────────────────────────────────
    // Feature 1: Whisper (local AI) is primary; browser SpeechRecognition is fallback
    const { latestCaption: legacyCaption } = useCaptions(socket, userId, displayName, captionsEnabled && !whisper.isReady)
    const latestCaption = captionsEnabled
        ? (whisper.latestCaption ?? legacyCaption)
        : null

    // ── Participants list from server ─────────────────────────────────────────
    useEffect(() => {
        if (!socket) return
        const onUpdate = (list: Participant[]) => setParticipants(list)
        socket.on("participants-update", onUpdate)
        return () => { socket.off("participants-update", onUpdate) }
    }, [socket])

    // ── Kicked event ──────────────────────────────────────────────────────────
    useEffect(() => {
        if (!socket) return
        socket.on("kicked", () => {
            alert("You have been removed from this meeting by the host.")
            endCall()
        })
        socket.on("force-mute", () => {
            if (localStream) {
                localStream.getAudioTracks().forEach(t => { t.enabled = false })
                setIsMuted(true)
                socket.emit("status-update", { userId, isMuted: true, isVideoOff })
            }
        })
        socket.on("room-locked", (locked: boolean) => setRoomLocked(locked))
        return () => {
            socket.off("kicked")
            socket.off("force-mute")
            socket.off("room-locked")
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [socket, localStream])

    // ── Scam alerts ───────────────────────────────────────────────────────────
    useEffect(() => {
        if (!socket || !scam.isEnabled) return
        if (scam.isHighRisk) {
            socket.emit("scam-alert", {
                participantId: userId,
                riskScore: scam.riskScore,
                triggeredFeatures: Object.entries(scam.scores).filter(([, v]) => v > 50).map(([k]) => k),
            })
        }
    }, [scam.isHighRisk, scam.riskScore, socket, scam.isEnabled, userId, scam.scores])

    useEffect(() => {
        if (!socket) return
        const onAlert = (data: { participantId: string; riskScore: number; triggeredFeatures: string[] }) => {
            if (data.participantId !== userId) setIncomingAlert(data)
        }
        socket.on("scam-alert", onAlert)
        return () => { socket.off("scam-alert", onAlert) }
    }, [socket, userId])

    useEffect(() => {
        if (!socket) return
        socket.emit("request-graph", meetingId)
        const onGraphUpdate = (graph: FraudGraph) => setFraudGraph(graph)
        socket.on("graph-update", onGraphUpdate)
        return () => { socket.off("graph-update", onGraphUpdate) }
    }, [socket, meetingId])



    // ── Analyze incoming chat messages for scam sentiment ─────────────────────
    useEffect(() => {
        const lastMsg = chat.messages[chat.messages.length - 1]
        if (!lastMsg || lastMsg.senderId === userId) return
        sentiment.analyzeText(lastMsg.text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chat.messages.length])

    // ── Floating reactions display ────────────────────────────────────────────
    useEffect(() => {
        reactions.reactions.forEach(r => {
            const floating = { id: r.id, emoji: r.emoji, x: Math.random() * 80 + 10 }
            setFloatingReactions(prev => [...prev, floating])
            setTimeout(() => setFloatingReactions(prev => prev.filter(f => f.id !== r.id)), 3500)
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reactions.reactions.length])

    // ── Meeting timer ─────────────────────────────────────────────────────────
    useEffect(() => {
        const interval = setInterval(() => {
            const diff = Math.floor((Date.now() - meetingStartTime) / 1000)
            const m = Math.floor(diff / 60)
            const s = diff % 60
            setElapsed(`${m}:${s.toString().padStart(2, "0")}`)
        }, 1000)
        return () => clearInterval(interval)
    }, [meetingStartTime])

    useEffect(() => { setMounted(true) }, [])

    // ── Keyboard shortcuts ────────────────────────────────────────────────────
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement
            if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return
            switch (e.key.toUpperCase()) {
                case "M": toggleAudio(); break
                case "V": toggleVideo(); break
                case "C": setActiveSidebarTab(t => t === "chat" ? "scam" : "chat"); break
                case "S": isScreenSharing ? stopScreenShare() : startScreenShare(); break
                case "R": break // Reactions bar is toggle via button
                case "ESCAPE": setShowSettings(false); setShowInfo(false); setShowWhiteboard(false); break
            }
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isMuted, isVideoOff, isScreenSharing])

    // ── Controls ──────────────────────────────────────────────────────────────
    const toggleAudio = useCallback(() => {
        if (localStream) {
            const next = !isMuted
            localStream.getAudioTracks().forEach(t => { t.enabled = !next })
            setIsMuted(next)
            socket?.emit("status-update", { userId, isMuted: next, isVideoOff })
        }
    }, [localStream, isMuted, socket, userId, isVideoOff])

    const toggleVideo = useCallback(() => {
        if (localStream) {
            const next = !isVideoOff
            localStream.getVideoTracks().forEach(t => { t.enabled = !next })
            setIsVideoOff(next)
            socket?.emit("status-update", { userId, isMuted, isVideoOff: next })
        }
    }, [localStream, isVideoOff, socket, userId, isMuted])

    const toggleHand = useCallback(() => {
        const next = !handRaised
        setHandRaised(next)
        socket?.emit(next ? "raise-hand" : "lower-hand", userId)
    }, [handRaised, socket, userId])

    const startRecording = async () => {
        try {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
            const mr = new MediaRecorder(displayStream, { mimeType: "video/webm; codecs=vp9" })
            mediaRecorderRef.current = mr
            recordedChunksRef.current = []
            mr.ondataavailable = e => { if (e.data.size > 0) recordedChunksRef.current.push(e.data) }
            mr.onstop = () => {
                const blob = new Blob(recordedChunksRef.current, { type: "video/webm" })
                const url = URL.createObjectURL(blob)
                const a = document.createElement("a"); a.href = url; a.download = `Meet-${meetingId}.webm`
                document.body.appendChild(a); a.click(); window.URL.revokeObjectURL(url)

                // Export intelligent transcript and perfectly synced subtitles
                if (recordingStartTimeRef.current) {
                    // Merge local Whisper transcript with remote Socket captions
                    const allCaptions: GlobalCaption[] = [
                        ...globalTranscriptRef.current,
                        ...whisper.transcriptHistory.map(s => ({ speakerId: userId, speakerName: s.speakerName, text: s.text, timestamp: s.timestamp }))
                    ];
                    
                    const mdStr = generateMarkdownNotes(allCaptions, meetingId as string)
                    const vttStr = generateVTT(allCaptions, recordingStartTimeRef.current)
                    
                    const mdBlob = new Blob([mdStr], { type: "text/markdown" })
                    const mdUrl = URL.createObjectURL(mdBlob)
                    const mdA = document.createElement("a"); mdA.href = mdUrl; mdA.download = `Meet-${meetingId}-Transcript.md`
                    document.body.appendChild(mdA); mdA.click(); window.URL.revokeObjectURL(mdUrl)

                    const vttBlob = new Blob([vttStr], { type: "text/vtt" })
                    const vttUrl = URL.createObjectURL(vttBlob)
                    const vttA = document.createElement("a"); vttA.href = vttUrl; vttA.download = `Meet-${meetingId}-Subtitles.vtt`
                    document.body.appendChild(vttA); vttA.click(); window.URL.revokeObjectURL(vttUrl)
                }

                setIsRecording(false); displayStream.getTracks().forEach(t => t.stop())
                recordingStartTimeRef.current = null
            }
            mr.start(); 
            setIsRecording(true)
            recordingStartTimeRef.current = Date.now()
            displayStream.getVideoTracks()[0].onended = () => mr.stop()
        } catch (err) { console.error("Recording failed:", err) }
    }
    const stopRecording = () => { if (mediaRecorderRef.current && isRecording) mediaRecorderRef.current.stop() }

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            containerRef.current?.requestFullscreen()
            setIsFullscreen(true)
        } else {
            document.exitFullscreen()
            setIsFullscreen(false)
        }
    }

    const togglePiP = async () => {
        if (!('documentPictureInPicture' in window)) {
            // Fallback for unsupported browsers
            alert("Document Picture-in-Picture API is not supported in your browser.");
            return;
        }
        try {
            // @ts-expect-error
            const pipWindow = await window.documentPictureInPicture.requestWindow({ width: 640, height: 360 });
            if (videoGridContainerRef.current) {
                // Move grid into PiP window
                pipWindow.document.body.appendChild(videoGridContainerRef.current);
                // Copy styles to PiP window
                Array.from(document.styleSheets).forEach(styleSheet => {
                    try {
                        if (styleSheet.cssRules) {
                            const newStyleEl = document.createElement('style');
                            Array.from(styleSheet.cssRules).forEach(rule => {
                                newStyleEl.appendChild(document.createTextNode(rule.cssText));
                            });
                            pipWindow.document.head.appendChild(newStyleEl);
                        }
                    } catch (e) { /* ignore cross-origin stylesheet errs */ }
                });
                
                pipWindow.addEventListener("pagehide", () => {
                    // Move it back when closed
                    const videoAreaInner = document.getElementById("video-area-inner");
                    if (videoAreaInner && videoGridContainerRef.current) {
                        videoAreaInner.appendChild(videoGridContainerRef.current);
                    }
                });
            }
        } catch (e) {
            console.error("Failed to start PiP", e);
        }
    }

    const endCall = () => {
        stopRecording()
        // Feature 2: Show AI summary if we have Whisper transcript
        const transcript = whisper.getFullTranscript()
        if (transcript.trim()) {
            setMeetingDurationAtEnd(Date.now() - meetingStartTime)
            cameraManager.stopStream()
            setShowSummaryModal(true)
            return
        }
        cameraManager.stopStream()
        router.push("/")
    }

    const finishAndLeave = () => {
        setShowSummaryModal(false)
        router.push("/")
    }

    const unsortedStreams = [
        { id: 'local', stream: finalLocalStream, label: displayName },
        ...Object.entries(remoteStreams).map(([id, stream]) => ({
            id,
            stream,
            label: participants.find(p => p.userId === id)?.displayName || `Guest`
        }))
    ]

    const allStreams = [...unsortedStreams].sort((a, b) => {
        if (a.id === 'local') return -1;
        if (b.id === 'local') return 1;
        if (a.id === activeSpeakerId) return -1;
        if (b.id === activeSpeakerId) return 1;
        return 0;
    });

    const outerBorder = scam.isHighRisk
        ? "2px solid rgba(239,68,68,0.8)"
        : scam.isMediumRisk
            ? "2px solid rgba(245,158,11,0.6)"
            : "2px solid rgba(124, 58, 237, 0.3)" // CLARIVOX purple glow

    useEffect(() => {
        if (!socket) return
        
        // Track remote captions for global transcription
        const handleRemoteCaption = (cap: any) => {
            if (cap.speakerId !== userId) {
                globalTranscriptRef.current.push({
                    speakerId: cap.speakerId,
                    speakerName: cap.speakerName,
                    text: cap.text,
                    timestamp: cap.timestamp
                });
            }
        };
        
        const handleModeSelect = (mode: any) => setRoomMode(mode)
        socket.on("mode-select", handleModeSelect)
        socket.on("caption", handleRemoteCaption)

        // When a new user connects, re-broadcast the active roomMode if we are host
        const handleNewUser = () => {
            if (isHost && roomMode) {
                socket.emit("mode-select", roomMode);
            }
        };
        socket.on("user-connected", handleNewUser);

        // If host already picked a mode, sync immediately
        if (isHost && roomMode) {
            socket.emit("mode-select", roomMode);
        }
        
        return () => { 
            socket.off("mode-select", handleModeSelect)
            socket.off("caption", handleRemoteCaption)
            socket.off("user-connected", handleNewUser)
        }
    }, [socket, userId, isHost, roomMode])

    // Non-host auto-join fallback: ensure no friend is stuck if host is already in the room
    useEffect(() => {
        if (!isHost && roomMode === null) {
            const timer = setTimeout(() => {
                setRoomMode(prev => prev || 'office')
            }, 4000)
            return () => clearTimeout(timer)
        }
    }, [isHost, roomMode])

    if (roomMode === null) {
        return <ModeSelectionScreen 
            meetingId={meetingId}
            displayName={displayName}
            isHost={isHost}
            onSelectMode={(mode) => {
                setRoomMode(mode)
                if (socket) socket.emit("mode-select", mode)
            }}
            onSkip={() => {
                setRoomMode('office')
                if (socket) socket.emit("mode-select", 'office')
            }}
        />
    }

    // Base tabs available in all modes
    let sidebarTabs: { key: SidebarTab; icon: string; label: string }[] = [
        { key: 'scam' as SidebarTab, icon: '🛡️', label: 'AI Security' },
        { key: 'chat', icon: '💬', label: 'Chat' },
        { key: 'participants', icon: '👥', label: 'People' }
    ]

    if (roomMode === 'classroom') {
        sidebarTabs.push(
            { key: 'classroom' as SidebarTab, icon: '🏫', label: 'Class' },
            { key: 'attendance', icon: '🎓', label: 'Attendance' },
            { key: 'tutor', icon: '🤖', label: 'AI Tutor' },
            { key: 'engagement', icon: '📈', label: 'Engage' }
        )
    } else if (roomMode === 'interview') {
        sidebarTabs.push(
            { key: 'interview' as SidebarTab, icon: '🎤', label: 'Interview' }
        )
    } else if (roomMode === 'exam') {
        sidebarTabs.push(
            { key: 'exam_panel' as SidebarTab, icon: '📝', label: 'Exam Hall' }
        )
    }

    // Restrict student sidebars
    if (!isHost) {
        // Students only see limited tabs (preserve AI Security for personal defense)
        sidebarTabs = sidebarTabs.filter(tab => !['graph', 'breakout', 'engagement', 'exam_panel'].includes(tab.key))
        
        // Hide Chat and Polls in Exam Mode
        if (roomMode === 'exam') {
            sidebarTabs = sidebarTabs.filter(tab => !['chat', 'polls'].includes(tab.key))
        }
    }

    const renderActiveSidebarContent = () => (
        <>
            {activeSidebarTab === 'attendance' && (
                <AttendancePanel
                    isHost={isHost}
                    userId={userId}
                    displayName={displayName}
                    attendance={attendance}
                    roomMode={roomMode}
                />
            )}
            {activeSidebarTab === 'scam' && (
                <ScamDetectionPanel
                    riskScore={scam.riskScore} scores={scam.scores}
                    isHighRisk={scam.isHighRisk} isMediumRisk={scam.isMediumRisk}
                    isEnabled={scam.isEnabled} setIsEnabled={scam.setIsEnabled}
                    alertHistory={scam.alertHistory} audioLabel={audioDeepfake.label}
                    audioScore={audioDeepfake.score} deepfakeLabel={deepfake.label}
                    deepfakeScore={deepfake.confidence}
                    puppetLabel={mediaPipeFace.stressScore > 60 ? "Unnatural Expression" : "Natural Motion"}
                    puppetScore={mediaPipeFace.stressScore}
                    direLabel={dire.label}
                    direScore={dire.score} direMode={dire.mode} direServerOnline={dire.serverOnline}
                    detectedKeywords={voice.detectedKeywords} flaggedLinks={linkScanner.flaggedLinks}
                    lastDetectedQR={qrScanner.lastDetectedQR}
                    mlInsights={scam.mlInsights}
                    lstmPhase={lstm.phase}
                    lstmBootstrapProgress={lstm.bootstrapProgress}
                    aiOptions={aiOptions}
                    setAiOptions={setAiOptions}
                />
            )}
            {activeSidebarTab === 'classroom' && roomMode === 'classroom' && (
                <ErrorBoundary fallbackText="Classroom AI Offline">
                    <ClassroomDashboard 
                        isHost={isHost} userId={userId} displayName={displayName} 
                        session={classroom.session} launchQuiz={classroom.launchQuiz} 
                        endQuiz={classroom.endQuiz} addNote={classroom.addNote} 
                        getReportData={classroom.getReportData} transcript={whisper.getFullTranscript()} 
                    />
                </ErrorBoundary>
            )}
            {activeSidebarTab === 'interview' && roomMode === 'interview' && (
                <ErrorBoundary fallbackText="Interview Tracker Offline">
                    <InterviewerDashboard 
                        isHost={isHost} metrics={interview.metrics} flags={interview.flags} 
                        notes={interview.notes} interviewDuration={interview.interviewDuration} 
                        addFlag={interview.addFlag} addNote={interview.addNote} 
                        removeFlag={interview.removeFlag} getReportData={interview.getReportData} 
                        transcript={whisper.getFullTranscript()} 
                    />
                </ErrorBoundary>
            )}
            {activeSidebarTab === 'exam_panel' && roomMode === 'exam' && isHost && (
                <ErrorBoundary fallbackText="Exam Engine Offline">
                    <InvigilatorDashboard 
                        studentStatuses={exam.studentStatuses} violations={exam.violations} 
                        examState={exam.examState} examTimeRemaining={exam.examTimeRemaining} 
                        startExam={exam.startExam} endExam={exam.endExam} getGradedResults={exam.getGradedResults}
                    />
                </ErrorBoundary>
            )}
            {activeSidebarTab === 'chat' && (
                <ChatPanel
                    messages={chat.messages}
                    currentUserId={userId}
                    onSend={chat.sendMessage}
                    onSendImage={chat.sendImage}
                    onOpen={chat.markRead}
                    onClose={chat.markClosed}
                />
            )}
            {activeSidebarTab === 'participants' && (
                isHost ? (
                    <GlobalHostDashboard
                        participants={participants.length > 0 ? participants : [{ userId, displayName, isMuted, isVideoOff, handRaised, isHost: true }]}
                        currentUserId={userId}
                        roomMode={roomMode}
                        onMuteAll={() => socket?.emit("mute-all")}
                        onMuteUser={(uid) => socket?.emit("mute-user", { targetUserId: uid })}
                        onKickUser={(uid) => socket?.emit("kick-user", { targetUserId: uid })}
                        onBlockIp={(uid) => socket?.emit("ban-user", { targetUserId: uid })}
                    />
                ) : (
                    <ParticipantsPanel
                        participants={participants.length > 0 ? participants : [{ userId, displayName, isMuted, isVideoOff, handRaised, isHost: false }]}
                        currentUserId={userId}
                        isHost={isHost}
                        handRaised={handRaised}
                        onToggleHand={toggleHand}
                        onMuteAll={() => {}}
                        onMuteUser={(uid) => {}}
                        onKickUser={(uid) => {}}
                    />
                )
            )}
            {activeSidebarTab === 'qna' && <QnAPanel socket={socket} userId={userId} displayName={displayName} isHost={isHost} />}
            {activeSidebarTab === 'polls' && <PollsPanel socket={socket} userId={userId} displayName={displayName} isHost={isHost} />}
            {activeSidebarTab === 'breakout' && <BreakoutRoomsPanel socket={socket} userId={userId} isHost={isHost} participants={participants} mainRoomId={meetingId as string} />}
            {activeSidebarTab === 'graph' && <FraudNetworkGraph graph={fraudGraph} />}
            {activeSidebarTab === 'notify' && <NotificationManager meetingId={meetingId as string} />}
            {activeSidebarTab === 'tutor' && (
                <ErrorBoundary fallbackText="AI Tutor Offline">
                    <AITutorPanel 
                        isHost={isHost} 
                        socket={socket} 
                        studentId={userId} 
                        studentName={displayName} 
                        serverStatus={tutor.isServerActive} 
                        logs={tutor.logs} 
                    />
                </ErrorBoundary>
            )}
            {activeSidebarTab === 'engagement' && (
                <ErrorBoundary fallbackText="Engagement Analytics Offline">
                    <EngagementPanel
                        isHost={isHost}
                        participants={[
                            {
                                userId,
                                displayName,
                                isLocal: true,
                                engagement: localEngagement,
                            },
                            ...participants
                                .filter(p => p.userId !== userId)
                                .map(p => ({
                                    userId: p.userId,
                                    displayName: p.displayName,
                                    isLocal: false,
                                    engagement: {
                                        score: 0,
                                        level: 'Absent' as const,
                                        trend: 'stable' as const,
                                        history: [],
                                        breakdown: { gazeScore: 0, faceScore: 0, calmScore: 0, behaviorScore: 0 },
                                    },
                                }))
                        ]}
                    />
                </ErrorBoundary>
            )}
        </>
    )

    return (
        <div ref={containerRef} style={{
            backgroundColor: "#0b0f19", height: "100vh", display: "flex", flexDirection: "column",
            border: outerBorder, transition: "border-color 0.5s ease", boxSizing: "border-box", position: "relative",
            boxShadow: scam.isHighRisk ? "inset 0 0 100px rgba(239,68,68,0.2)" : "inset 0 0 50px rgba(124,58,237,0.05)"
        }}>
            {/* ── Modals ── */}
            {showSettings && <SettingsModal onClose={() => setShowSettings(false)} onDevicesSelected={() => { }} />}
            {showInfo && <MeetingInfoModal meetingId={meetingId} onClose={() => setShowInfo(false)} />}
            {showWhiteboard && socket && <Whiteboard socket={socket} roomId={meetingId} onClose={() => setShowWhiteboard(false)} />}
            {/* ── Feature 2: AI Meeting Summary Modal ── */}
            {showSummaryModal && (
                <MeetingSummaryModal
                    transcript={whisper.getFullTranscript()}
                    chatMessages={chat.messages.map(m => ({ sender: m.senderName, text: m.text }))}
                    durationMs={meetingDurationAtEnd}
                    participantNames={[displayName, ...participants.map(p => p.displayName)]}
                    onClose={finishAndLeave}
                />
            )}

            {/* ── Feature 3: Silero VAD status bar (shown when noise reduction on) ── */}
            {noiseReduction && (
                <div style={{
                    display: "flex", alignItems: "center", gap: "10px",
                    padding: "4px 16px",
                    background: "rgba(0,0,0,0.35)",
                    borderBottom: "1px solid rgba(255,255,255,0.05)",
                    fontSize: "11px",
                    zIndex: 10,
                }}>
                    <span style={{
                        width: "7px", height: "7px", borderRadius: "50%", flexShrink: 0,
                        background: sileroVAD.isSpeaking ? "#22c55e" : "#6b7280",
                        boxShadow: sileroVAD.isSpeaking ? "0 0 6px #22c55e" : "none",
                        transition: "background 0.15s, box-shadow 0.15s",
                    }} />
                    <span style={{ color: sileroVAD.isSpeaking ? "#22c55e" : "#6b7280" }}>
                        {sileroVAD.usingFallback
                            ? "🔇 Noise Gate (fallback)"
                            : sileroVAD.modelReady
                                ? "🧠 Silero VAD"
                                : "⏳ Loading VAD model…"}
                        {" · "}
                        {sileroVAD.isSpeaking ? "SPEAKING" : "SILENCE"}
                        {sileroVAD.modelReady && !sileroVAD.usingFallback && (
                            <span style={{ color: "#4b5563", marginLeft: "4px" }}>
                                ({Math.round(sileroVAD.speechProbability * 100)}%)
                            </span>
                        )}
                    </span>
                    {captionsEnabled && (
                        <span style={{ marginLeft: "auto", color: whisper.isReady ? "#60a5fa" : "#6b7280" }}>
                            {whisper.isReady
                                ? (whisper.isTranscribing ? "✍️ Transcribing…" : "🎙 Whisper ready")
                                : `⬇️ Loading Whisper… ${whisper.modelLoadProgress}%`}
                        </span>
                    )}
                </div>
            )}

            {/* ── Floating Reactions ── */}
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 100, overflow: "hidden" }}>
                {floatingReactions.map(r => (
                    <div key={r.id} style={{
                        position: "absolute", bottom: "100px", left: `${r.x}%`, fontSize: "36px",
                        animation: "floatUp 3.5s ease forwards", pointerEvents: "none"
                    }}>{r.emoji}</div>
                ))}
            </div>



            {/* ── Scam Alert Banner ── */}
            {scam.isHighRisk && scam.isEnabled && (
                <div style={{
                    background: "repeating-linear-gradient(45deg, #7f1212, #7f1212 10px, #a51c1c 10px, #a51c1c 20px)",
                    borderBottom: "4px solid #ef4444", boxShadow: "0 4px 20px rgba(239,68,68,0.5)",
                    padding: "12px 24px", display: "flex", alignItems: "center", justifyContent: "space-between",
                    zIndex: 50, animation: "strobeWarning 0.8s infinite alternate"
                }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "white" }}>
                        <span style={{ fontSize: "28px", animation: "pulse 1s infinite" }}>🚨</span>
                        <div>
                            <strong style={{ fontSize: "16px", letterSpacing: "1px", textTransform: "uppercase" }}>
                                CRITICAL WARNING: YOU ARE NOT SAFE
                            </strong>
                            <div style={{ fontSize: "12px", marginTop: "2px", fontWeight: "bold", background: "rgba(0,0,0,0.5)", padding: "2px 6px", borderRadius: "4px", display: "inline-block" }}>
                                FAKE FEED DETECTED (Risk Score: {scam.riskScore}/100) — DO NOT TRUST THIS CALLER
                            </div>
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                        <button onClick={endCall} style={{ background: "#ef4444", border: "2px solid white", color: "white", padding: "6px 16px", borderRadius: "6px", fontSize: "14px", fontWeight: "bold", cursor: "pointer" }}>
                            END CALL NOW
                        </button>
                        <button onClick={() => scam.resetScores()} style={{ background: "rgba(0,0,0,0.4)", border: "1px solid rgba(255,255,255,0.3)", color: "white", padding: "6px 12px", borderRadius: "6px", fontSize: "12px", cursor: "pointer" }}>
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            {/* ── Screen share banner ── */}
            {isScreenSharing && (
                <div style={{ background: "#1a73e8", padding: "8px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "white", fontSize: "14px" }}>📺 You are sharing your screen</span>
                    <button onClick={stopScreenShare} style={{ background: "white", border: "none", borderRadius: "6px", padding: "4px 12px", fontSize: "13px", cursor: "pointer", fontWeight: 600 }}>Stop Sharing</button>
                </div>
            )}

            {/* ── Kicked from room notification ── */}
            {roomLocked && !isHost && (
                <div style={{ background: "#f59e0b", padding: "6px 24px", color: "#000", fontSize: "13px", textAlign: "center" }}>
                    🔒 This meeting is locked — no new participants can join.
                </div>
            )}

            {/* ── Top Bar ── */}
            <div style={{ padding: "10px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
                <div style={{ color: "white", fontSize: "1.05rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "10px", flexWrap: "nowrap", overflowX: "auto" }}>
                    <img src="/clarivox-logo.png" alt="CLARIVOX" style={{ width: 28, height: 28, borderRadius: 6, boxShadow: "0 0 10px rgba(124,58,237,0.6)", flexShrink: 0 }} />
                    <span style={{ background: "linear-gradient(135deg, #a78bfa, #06b6d4)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: "0.06em", whiteSpace: "nowrap" }}>CLARIVOX</span>
                    <span style={{ color: "#5f6368", fontSize: "12px" }}>|</span>
                    <span style={{ color: "#9ca3af", fontSize: "13px", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {meetingId.length >= 9 ? meetingId.replace(/(\d{3})(\d{3})(\d{3})/, "$1-$2-$3") : meetingId}
                    </span>
                    {isArenaActive && (
                        <span style={{ fontSize: "0.7rem", background: "rgba(124,58,237,0.2)", color: "#a78bfa", border: "1px solid rgba(124,58,237,0.4)", padding: "2px 8px", borderRadius: 20, letterSpacing: "0.05em", whiteSpace: "nowrap" }}>
                            ⚡ ARENA {congestionProb > 0.55 ? "🔴" : congestionProb > 0.3 ? "🟡" : "🟢"}
                        </span>
                    )}
                    {isRecording && (
                        <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.8rem", backgroundColor: "rgba(234,67,53,0.15)", color: "#ea4335", padding: "3px 8px", borderRadius: "4px", whiteSpace: "nowrap" }}>
                            <span style={{ width: "7px", height: "7px", backgroundColor: "#ea4335", borderRadius: "50%", display: "inline-block", animation: "pulse 1.5s infinite" }} />
                            REC
                        </span>
                    )}
                    {handRaised && <span style={{ fontSize: "18px", animation: "pulse 1s infinite" }}>✋</span>}
                    {scam.isEnabled && (
                        <span style={{
                            fontSize: "11px", fontWeight: "700",
                            color: scam.isHighRisk ? "#ef4444" : scam.isMediumRisk ? "#f59e0b" : "#22c55e",
                            background: scam.isHighRisk ? "#ef444415" : scam.isMediumRisk ? "#f59e0b15" : "#22c55e15",
                            border: `1px solid ${scam.isHighRisk ? "#ef444440" : scam.isMediumRisk ? "#f59e0b40" : "#22c55e40"}`,
                            padding: "2px 8px", borderRadius: "99px", whiteSpace: "nowrap"
                        }}>
                            {scam.isHighRisk ? `🚨 Risk: ${scam.riskScore}` : scam.isMediumRisk ? `⚠️ Risk: ${scam.riskScore}` : "🛡️ Safe"}
                        </span>
                    )}
                    {aiOptimizationEnabled && (
                        <span style={{
                            fontSize: "11px", fontWeight: "700", color: "#8ab4f8",
                            background: "#8ab4f815", border: "1px solid #8ab4f840",
                            padding: "2px 8px", borderRadius: "99px", whiteSpace: "nowrap"
                        }}>
                            AI QoS: {arenaState && arenaState.totalAllocatedBitrate ? `${(arenaState.totalAllocatedBitrate / 1000).toFixed(0)}kbps` : "Optimal"}
                        </span>
                    )}
                </div>
                <div style={{ display: "flex", gap: "12px", alignItems: "center", color: "white", fontSize: "13px", flexShrink: 0 }}>
                    <span style={{ color: "#9ca3af", whiteSpace: "nowrap" }}>⏱ {elapsed}</span>
                    <span className="header-meta-desktop" style={{ color: "#9ca3af", whiteSpace: "nowrap" }}>{mounted ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>

                    <button className="header-meta-desktop" onClick={() => setShowInfo(true)} title="Meeting info" style={{ background: "none", border: "1px solid #5f6368", borderRadius: "6px", color: "white", padding: "4px 10px", cursor: "pointer", fontSize: "12px", whiteSpace: "nowrap" }}>📋 Info</button>
                    <button className="header-meta-desktop" onClick={togglePiP} title="Picture-in-Picture" style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "18px" }}>🪟</button>
                    <button className="header-meta-desktop" onClick={toggleFullscreen} title="Fullscreen" style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "18px" }}>{isFullscreen ? "⊡" : "⛶"}</button>
                    {isHost && (
                        <button onClick={() => { setRoomLocked(l => { const next = !l; socket?.emit("lock-room", next); return next }) }}
                            title={roomLocked ? "Unlock meeting" : "Lock meeting"}
                            style={{ background: "none", border: "none", color: roomLocked ? "#f59e0b" : "#9ca3af", cursor: "pointer", fontSize: "18px" }}>
                            {roomLocked ? "🔒" : "🔓"}
                        </button>
                    )}
                </div>
            </div>

            {/* ── Main Area ── */}
            <div className="main-area" style={{ flex: 1, padding: "16px", display: "flex", gap: "16px", overflow: "hidden" }}>
                {/* Video grid */}
                <div className="video-area" id="video-area-inner" style={{ flex: 1, position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", height: "100%", minHeight: 0, width: "100%" }}>
                    {roomMode === 'exam' && !isHost ? (
                        <ExamStudentView
                            examState={exam.examState}
                            questions={exam.questions}
                            answers={exam.answers}
                            examTimeRemaining={exam.examTimeRemaining}
                            setAnswer={exam.setAnswer}
                            submitExam={exam.submitExam}
                            violations={exam.violations.filter(v => v.studentId === userId)}
                            mediaPipeFace={mediaPipeFace}
                            reportViolation={exam.reportViolation}
                        />
                    ) : pinnedId || layoutMode === 'spotlight' ? (
                        <>
                            <div style={{ height: "calc(100% - 120px)" }}>
                                <VideoPlayer
                                    stream={allStreams.find(s => s.id === (pinnedId || allStreams[0].id))?.stream || null}
                                    muted={pinnedId === 'local'}
                                    label={allStreams.find(s => s.id === (pinnedId || allStreams[0].id))?.label}
                                    isPinned
                                    isLocal={(pinnedId || allStreams[0]?.id) === 'local'}
                                    deepfakeLabel={(pinnedId || allStreams[0]?.id) === 'local' ? null : null}
                                    riskScore={undefined}
                                />
                            </div>
                            <div style={{ height: "100px", display: "flex", gap: "8px", marginTop: "12px", overflowX: "auto" }}>
                                {allStreams.filter(s => s.id !== (pinnedId || allStreams[0]?.id)).map(({ id, stream, label }) => (
                                    <div key={id} style={{ flexShrink: 0, width: "160px", cursor: "pointer" }} onClick={() => setPinnedId(id)}>
                                        <VideoPlayer stream={stream} muted={id === 'local'} label={label} isLocal={id === 'local'} />
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div
                            ref={videoGridContainerRef}
                            style={{
                                display: "flex",
                                flexWrap: "wrap",
                                alignContent: "center",
                                justifyContent: "center",
                                gap: "12px",
                                width: "100%",
                                height: "100%",
                                minHeight: 0,
                                flex: 1
                        }}>
                            {allStreams.map(({ id, stream, label }) => {
                                const hasDim = gridDimensions.tileWidth > 40 && gridDimensions.tileHeight > 40;
                                return (
                                    <div
                                        key={id}
                                        onClick={() => setPinnedId(id)}
                                        style={{
                                            cursor: "pointer",
                                            width: hasDim ? `${gridDimensions.tileWidth}px` : (allStreams.length === 1 ? "100%" : "calc(50% - 12px)"),
                                            height: hasDim ? `${gridDimensions.tileHeight}px` : (allStreams.length === 1 ? "100%" : "auto"),
                                            maxWidth: allStreams.length === 1 ? "960px" : "100%",
                                            maxHeight: allStreams.length === 1 ? "540px" : "100%",
                                            minWidth: "260px",
                                            minHeight: "180px",
                                            aspectRatio: "16/9",
                                            transition: "all 0.3s ease"
                                        }}
                                    >
                                        <VideoPlayer
                                            ref={id === 'local' ? localVideoRef : undefined}
                                            stream={stream}
                                            muted={id === 'local'}
                                            label={label}
                                            isLocal={id === 'local'}
                                            riskScore={id !== 'local' ? scam.riskScore : undefined}
                                            deepfakeLabel={id === 'local' ? null : (deepfake.label || null)}
                                            isActiveSpeaker={activeSpeakerId === id}
                                            networkQuality={networkQualities[id]?.quality}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Caption overlay */}
                    {captionsEnabled && latestCaption && (
                        <div style={{
                            position: "absolute", bottom: "12px", left: "50%", transform: "translateX(-50%)",
                            background: "rgba(0,0,0,0.8)", color: "white", padding: "8px 20px",
                            borderRadius: "8px", fontSize: "16px", maxWidth: "80%", textAlign: "center",
                            backdropFilter: "blur(4px)"
                        }}>
                            <span style={{ color: "#8ab4f8", fontSize: "12px", marginRight: "8px" }}>{latestCaption.speakerName}:</span>
                            {latestCaption.text}
                        </div>
                    )}

                    {/* Floating active panel toggle on mobile */}
                    <div className="mobile-only-fab" style={{
                        position: "absolute", top: "12px", right: "12px", zIndex: 40
                    }}>
                        <button onClick={() => setMobilePanelOpen(true)} style={{
                            background: "rgba(31, 41, 55, 0.85)", backdropFilter: "blur(8px)",
                            border: "1px solid rgba(255,255,255,0.15)", borderRadius: "20px",
                            padding: "6px 12px", color: "white", display: "flex", alignItems: "center",
                            gap: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
                        }}>
                            <span>{sidebarTabs.find(t => t.key === activeSidebarTab)?.icon || "🛡️"}</span>
                            <span>{sidebarTabs.find(t => t.key === activeSidebarTab)?.label || "AI Panel"}</span>
                            {chat.unreadCount > 0 && (
                                <span style={{ background: "#ef4444", borderRadius: "50%", padding: "1px 5px", fontSize: "10px" }}>{chat.unreadCount}</span>
                            )}
                        </button>
                    </div>
                </div>

                {/* ── Sidebar ── */}
                <div className="sidebar desktop-sidebar" style={{ width: "320px", display: "flex", flexDirection: "column", gap: "10px", flexShrink: 0 }}>
                    {/* Sidebar tabs */}
                    <div style={{ display: "flex", gap: "3px", flexWrap: "wrap" }}>
                        {sidebarTabs.map(tab => (
                            <button key={tab.key} onClick={() => {
                                setActiveSidebarTab(tab.key)
                                if (tab.key === "chat") chat.markRead()
                            }} style={{
                                flex: 1, padding: "5px 2px", borderRadius: "8px", cursor: "pointer",
                                background: activeSidebarTab === tab.key ? "#3c4043" : "transparent",
                                color: activeSidebarTab === tab.key ? "white" : "#9ca3af",
                                border: activeSidebarTab === tab.key ? "1px solid #ffffff20" : "1px solid transparent",
                                fontSize: "10px", display: "flex", alignItems: "center", justifyContent: "center",
                                gap: "2px", transition: "all 0.2s", whiteSpace: "nowrap", position: "relative"
                            }}>
                                {tab.icon} {tab.label}
                                {tab.key === "chat" && chat.unreadCount > 0 && (
                                    <span style={{
                                        position: "absolute", top: "-4px", right: "-2px",
                                        background: "#ea4335", color: "white", borderRadius: "50%",
                                        fontSize: "9px", width: "16px", height: "16px",
                                        display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold"
                                    }}>{chat.unreadCount}</span>
                                )}
                                {tab.key === "participants" && (
                                    <span style={{ background: "#5f6368", borderRadius: "99px", padding: "0 5px", fontSize: "9px", marginLeft: "2px" }}>
                                        {participants.length || 1}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>

                    <div style={{ flex: 1, overflowY: "auto", height: "calc(100% - 46px)" }}>
                        {renderActiveSidebarContent()}
                    </div>
                </div>
            </div>

            {/* ── Mobile Full-Screen Panel Drawer ── */}
            {mobilePanelOpen && (
                <div style={{
                    position: "fixed", inset: 0, zIndex: 9200,
                    backgroundColor: "#0f172a", display: "flex", flexDirection: "column"
                }}>
                    {/* Panel Header */}
                    <div style={{
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.1)",
                        background: "#1e293b", flexShrink: 0
                    }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "white", fontWeight: "700", fontSize: "15px" }}>
                            <span>{sidebarTabs.find(t => t.key === activeSidebarTab)?.icon || "📱"}</span>
                            <span>{sidebarTabs.find(t => t.key === activeSidebarTab)?.label || "Panel"}</span>
                        </div>
                        {/* Horizontal Tab Chips */}
                        <div style={{ display: "flex", gap: "6px", overflowX: "auto", maxWidth: "55%", padding: "2px 0" }}>
                            {sidebarTabs.map(tab => (
                                <button key={tab.key} onClick={() => {
                                    setActiveSidebarTab(tab.key);
                                    if (tab.key === "chat") chat.markRead();
                                }} style={{
                                    padding: "4px 10px", borderRadius: "14px",
                                    background: activeSidebarTab === tab.key ? "#3b82f6" : "rgba(255,255,255,0.08)",
                                    color: "white", border: "none", fontSize: "11px", whiteSpace: "nowrap", cursor: "pointer"
                                }}>
                                    {tab.icon} {tab.label}
                                </button>
                            ))}
                        </div>
                        <button onClick={() => setMobilePanelOpen(false)} style={{
                            background: "rgba(255,255,255,0.1)", border: "none", color: "white",
                            width: "32px", height: "32px", borderRadius: "50%", cursor: "pointer",
                            display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px", fontWeight: "bold"
                        }}>
                            ✕
                        </button>
                    </div>
                    {/* Panel Content (Full Height, Scrollable) */}
                    <div style={{ flex: 1, overflowY: "auto", padding: "14px 12px" }}>
                        {renderActiveSidebarContent()}
                    </div>
                </div>
            )}

            {/* ── Control Bar ── */}
            <div className="control-bar" style={{ height: "80px", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 20px", flexShrink: 0 }}>
                {/* Left: scan input */}
                <div className="control-left" style={{ flex: 1 }}>
                    <input type="text" placeholder="Scan link (e.g. bit.ly/refund)" value={mockChatInput}
                        onChange={e => setMockChatInput(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter" && mockChatInput.trim()) { linkScanner.scanMessage(mockChatInput); setMockChatInput("") } }}
                        style={{ background: "#202124", color: "white", border: "1px solid #5f6368", borderRadius: "20px", padding: "7px 14px", fontSize: "13px", width: "220px", outline: "none" }}
                    />
                </div>

                {/* Center: main controls */}
                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", flex: 1 }}>
                    {/* Primary Controls */}
                    <CtrlBtn onClick={toggleAudio} active={isMuted} title="Mute (M)">
                        {isMuted
                            ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="1" y1="1" x2="23" y2="23" /><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" /><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>
                            : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></svg>
                        }
                    </CtrlBtn>
                    <CtrlBtn onClick={toggleVideo} active={isVideoOff} title="Camera (V)">
                        {isVideoOff
                            ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                            : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" /></svg>
                        }
                    </CtrlBtn>
                    {isHost && (
                        <CtrlBtn onClick={isScreenSharing ? stopScreenShare : startScreenShare} active={isScreenSharing} title="Screen Share (S)" activeColor="#22c55e">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>
                        </CtrlBtn>
                    )}
                    {(!isExam || isHost) && <ReactionsBar onReact={reactions.sendReaction} />}

                    <div style={{ width: "1px", height: "32px", background: "rgba(255,255,255,0.1)", margin: "0 6px" }} />

                    {/* Group 1: Security & AI */}
                    <DropUpMenu title="Security" icon="🛡️" badge={scam.isHighRisk ? "!" : undefined} onMobileClick={() => setActiveMobileSheet("security")}>
                        {isHost && <MenuItem onClick={() => setRoomLocked(l => { const next = !l; socket?.emit("lock-room", next); return next })} icon={roomLocked ? "🔒" : "🔓"} label={roomLocked ? "Unlock Meeting" : "Lock Meeting"} active={roomLocked} />}
                        {isHost && <MenuItem onClick={() => setAiOptimizationEnabled(v => !v)} icon="🚀" label="AI Call Optimizer" active={aiOptimizationEnabled} />}
                        <MenuItem onClick={() => setActiveSidebarTab("scam")} icon="🛑" label="Scam AI Dashboard" active={activeSidebarTab === "scam"} danger={scam.isHighRisk} />
                        <MenuItem onClick={() => setActiveSidebarTab("graph")} icon="🕸️" label="Network Threats" active={activeSidebarTab === "graph"} />
                    </DropUpMenu>

                    {/* Group 2: Audio/Video Effects */}
                    <DropUpMenu title="Effects" icon="✨" onMobileClick={() => setActiveMobileSheet("effects")}>
                        <MenuItem onClick={() => setBgMode(m => m === "none" ? "blur" : m === "blur" ? "image" : "none")} icon="🖼️" label="Virtual Background" active={bgMode !== "none"} />
                        <MenuItem onClick={() => setNoiseReduction(v => !v)} icon="🤫" label="Noise Cancellation" active={noiseReduction} />
                    </DropUpMenu>

                    {/* Group 3: Apps & Tools */}
                    <DropUpMenu title="Apps" icon="🛠️" onMobileClick={() => setActiveMobileSheet("apps")}>
                        <MenuItem onClick={() => setActiveSidebarTab("qna")} icon="❓" label="Q&A" active={activeSidebarTab === "qna"} />
                        <MenuItem onClick={() => setActiveSidebarTab("polls")} icon="📊" label="Polls" active={activeSidebarTab === "polls"} />
                        {isHost && <MenuItem onClick={() => setActiveSidebarTab("breakout")} icon="🚪" label="Breakout Rooms" active={activeSidebarTab === "breakout"} />}
                        {isHost && <MenuItem onClick={() => setShowWhiteboard(v => !v)} icon="🖍️" label="Whiteboard" active={showWhiteboard} />}
                        {isHost && <MenuItem onClick={isRecording ? stopRecording : startRecording} icon="⏺️" label="Record Meeting" active={isRecording} danger={isRecording} />}
                    </DropUpMenu>

                    {/* Group 4: View & Preferences */}
                    <DropUpMenu title="View" icon="👁️" onMobileClick={() => setActiveMobileSheet("view")}>
                        <MenuItem onClick={() => setCaptionsEnabled(v => !v)} icon="💬" label="Live Captions" active={captionsEnabled} />
                        <MenuItem onClick={() => setPinnedId(null)} icon="🔠" label="Grid View" active={pinnedId === null} />
                        <MenuItem onClick={togglePiP} icon="🪟" label="Picture-in-Picture" />
                        <MenuItem onClick={toggleFullscreen} icon={isFullscreen ? "⊡" : "⛶"} label="Fullscreen" active={isFullscreen} />
                        <MenuItem onClick={() => setTheme(t => t === "dark" ? "light" : "dark")} icon={theme === "dark" ? "☀️" : "🌙"} label={`${theme === "dark" ? "Light" : "Dark"} Theme`} />
                        <MenuItem onClick={() => setShowSettings(true)} icon="⚙️" label="Device Settings" />
                    </DropUpMenu>

                    {/* End call */}
                    <div style={{ width: "1px", height: "32px", background: "rgba(255,255,255,0.1)", margin: "0 6px" }} />
                    <button onClick={endCall} title="End call" style={{
                        width: "60px", height: "40px", borderRadius: "24px", background: "#ea4335",
                        color: "white", border: "none", display: "flex", alignItems: "center",
                        justifyContent: "center", cursor: "pointer", marginLeft: "4px"
                    }}>
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" /><line x1="23" y1="1" x2="1" y2="23" /></svg>
                    </button>
                </div>

                <div style={{ flex: 1 }} />

                <style>{`
                    @keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(234,67,53,0.7); } 70% { box-shadow: 0 0 0 6px rgba(234,67,53,0); } 100% { box-shadow: 0 0 0 0 rgba(234,67,53,0); } }
                    @keyframes strobeWarning { 0% { opacity:1; filter: brightness(1); } 50% { opacity:0.9; filter: brightness(1.2); } 100% { opacity:0.95; filter: brightness(0.8); } }
                    @keyframes floatUp { 0% { opacity:1; transform: translateY(0); } 100% { opacity:0; transform: translateY(-200px); } }
                    @keyframes slideUp { from { opacity:0; transform: translateX(-50%) translateY(10px); } to { opacity:1; transform: translateX(-50%) translateY(0); } }
                    
                    /* Mobile Responsive Layout overrides */
                    .mobile-only-fab {
                        display: none;
                    }
                    @media (max-width: 768px) {
                        .mobile-only-fab {
                            display: block !important;
                        }
                        .main-area {
                            flex-direction: column !important;
                            padding: 4px !important;
                            gap: 0 !important;
                        }
                        .video-area {
                            width: 100% !important;
                            height: 100% !important;
                        }
                        .desktop-sidebar {
                            display: none !important;
                        }
                        .control-bar {
                            width: 100% !important;
                            overflow-x: auto !important;
                            overflow-y: hidden !important;
                            justify-content: space-around !important;
                            padding: 8px 8px !important;
                            height: auto !important;
                            min-height: 70px !important;
                            background: #111827 !important;
                            border-top: 1px solid rgba(255,255,255,0.08) !important;
                            padding-bottom: max(16px, env(safe-area-inset-bottom)) !important;
                            -webkit-overflow-scrolling: touch;
                        }
                        .control-left {
                            display: none !important;
                        }
                        .header-meta-desktop {
                            display: none !important;
                        }
                    }
                    @keyframes slideUpSheet {
                        from { transform: translateY(100%); }
                        to { transform: translateY(0); }
                    }
                `}</style>
            </div>

            {/* ── Mobile Bottom Sheet for Sub-options ── */}
            {activeMobileSheet && (
                <div style={{
                    position: "fixed", inset: 0, zIndex: 9500,
                    backgroundColor: "rgba(0, 0, 0, 0.7)", backdropFilter: "blur(8px)",
                    display: "flex", flexDirection: "column", justifyContent: "flex-end"
                }} onClick={() => setActiveMobileSheet(null)}>
                    <div style={{
                        background: "#1e2430", borderTopLeftRadius: "24px", borderTopRightRadius: "24px",
                        borderTop: "1px solid rgba(255,255,255,0.15)", maxHeight: "82vh",
                        display: "flex", flexDirection: "column", overflow: "hidden",
                        boxShadow: "0 -12px 48px rgba(0,0,0,0.85)",
                        paddingBottom: "max(24px, env(safe-area-inset-bottom))",
                        animation: "slideUpSheet 0.22s cubic-bezier(0.16, 1, 0.3, 1)"
                    }} onClick={e => e.stopPropagation()}>
                        {/* Drag Handle Bar */}
                        <div style={{ width: "40px", height: "4px", borderRadius: "2px", background: "rgba(255,255,255,0.25)", margin: "10px auto 4px" }} />
                        
                        {/* Sheet Header */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 20px 14px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                            <div>
                                <div style={{ color: "white", fontWeight: "700", fontSize: "17px" }}>
                                    {activeMobileSheet === 'security' && "🛡️ Security & AI Defense"}
                                    {activeMobileSheet === 'effects' && "✨ Video & Audio Effects"}
                                    {activeMobileSheet === 'apps' && "🛠️ Apps & Collaboration"}
                                    {activeMobileSheet === 'view' && "👁️ View & Preferences"}
                                </div>
                                <div style={{ color: "#9ca3af", fontSize: "12px", marginTop: "2px" }}>
                                    {activeMobileSheet === 'security' && "Deepfake prevention, scam shield & active guards"}
                                    {activeMobileSheet === 'effects' && "Virtual backgrounds and noise suppression"}
                                    {activeMobileSheet === 'apps' && "Meeting utilities, chat, attendance and AI tools"}
                                    {activeMobileSheet === 'view' && "Layout, captions and display preferences"}
                                </div>
                            </div>
                            <button onClick={() => setActiveMobileSheet(null)} style={{
                                background: "rgba(255,255,255,0.1)", border: "none", color: "#e5e7eb",
                                width: "32px", height: "32px", borderRadius: "50%", cursor: "pointer",
                                display: "flex", alignItems: "center", justifyContent: "center", fontSize: "16px"
                            }}>
                                ✕
                            </button>
                        </div>

                        {/* Content */}
                        <div style={{ overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                            {activeMobileSheet === 'security' && (
                                <>
                                    {/* Security Status Card */}
                                    <div style={{
                                        padding: "12px 16px", borderRadius: "12px",
                                        background: scam.isHighRisk ? "rgba(239,68,68,0.15)" : "rgba(34,197,94,0.12)",
                                        border: `1px solid ${scam.isHighRisk ? "#ef444450" : "#22c55e50"}`,
                                        display: "flex", alignItems: "center", justifyContent: "space-between"
                                    }}>
                                        <div>
                                            <div style={{ fontSize: "13px", fontWeight: "700", color: scam.isHighRisk ? "#ef4444" : "#22c55e" }}>
                                                {scam.isHighRisk ? "🚨 HIGH RISK THREAT" : "🛡️ ACTIVE DEFENSE OPERATIONAL"}
                                            </div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af", marginTop: "2px" }}>
                                                {scam.isHighRisk ? "Suspicious anomalies detected in session" : "All participants verified with neural biometrics"}
                                            </div>
                                        </div>
                                        <div style={{
                                            fontSize: "13px", fontWeight: "bold", padding: "4px 10px", borderRadius: "8px",
                                            background: scam.isHighRisk ? "#ef4444" : "#22c55e", color: "white"
                                        }}>
                                            Risk: {scam.riskScore}/100
                                        </div>
                                    </div>

                                    {/* Sub-option: Scam AI Dashboard */}
                                    <button onClick={() => { setActiveSidebarTab("scam"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                    }}>
                                        <span style={{ fontSize: "22px" }}>🛑</span>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: "14px", fontWeight: "600" }}>Scam AI Dashboard</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Deepfake confidence, audio stress & LSTM risk gauges</div>
                                        </div>
                                        <span style={{ color: "#8ab4f8", fontSize: "13px" }}>Open →</span>
                                    </button>

                                    {/* Sub-option: Risk Analysis */}
                                    <button onClick={() => { setActiveSidebarTab("scam"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                    }}>
                                        <span style={{ fontSize: "22px" }}>📊</span>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: "14px", fontWeight: "600" }}>Risk Analysis & Breakdown</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Multi-modal weighted fraud indicators</div>
                                        </div>
                                        <span style={{ color: "#8ab4f8", fontSize: "13px" }}>Analyze →</span>
                                    </button>

                                    {/* Sub-option: Network Threats Graph */}
                                    <button onClick={() => { setActiveSidebarTab("graph"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                    }}>
                                        <span style={{ fontSize: "22px" }}>🕸️</span>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: "14px", fontWeight: "600" }}>Network Threats Graph</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Real-time peer topology & sybil attack monitoring</div>
                                        </div>
                                        <span style={{ color: "#8ab4f8", fontSize: "13px" }}>View →</span>
                                    </button>

                                    {/* Sub-option: Link Scanner */}
                                    <button onClick={() => {
                                        const url = prompt("Enter URL to scan for phishing/scam:");
                                        if (url && url.trim()) {
                                            linkScanner.scanMessage(url);
                                            setActiveSidebarTab("scam");
                                            setMobilePanelOpen(true);
                                        }
                                        setActiveMobileSheet(null);
                                    }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                    }}>
                                        <span style={{ fontSize: "22px" }}>🔗</span>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: "14px", fontWeight: "600" }}>Link Scanner</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Verify URLs against zero-day phishing databases</div>
                                        </div>
                                        <span style={{ color: "#8ab4f8", fontSize: "13px" }}>Scan →</span>
                                    </button>

                                    {/* Sub-option: Participant Verification */}
                                    <button onClick={() => { setActiveSidebarTab("participants"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                    }}>
                                        <span style={{ fontSize: "22px" }}>👤</span>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: "14px", fontWeight: "600" }}>Participant Verification</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Verify {participants.length || 1} participant identity signatures</div>
                                        </div>
                                        <span style={{ color: "#8ab4f8", fontSize: "13px" }}>Check →</span>
                                    </button>

                                    {/* Sub-option: Security Alerts */}
                                    <button onClick={() => { setActiveSidebarTab("scam"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "12px 14px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                    }}>
                                        <span style={{ fontSize: "22px" }}>🚨</span>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: "14px", fontWeight: "600" }}>Security Alerts Log</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>{scam.alertHistory.length} events logged in session</div>
                                        </div>
                                        <span style={{ color: "#8ab4f8", fontSize: "13px" }}>Log →</span>
                                    </button>

                                    {/* Host Controls */}
                                    {isHost && (
                                        <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: "10px", marginTop: "6px", display: "flex", flexDirection: "column", gap: "8px" }}>
                                            <div style={{ fontSize: "11px", fontWeight: "700", color: "#9ca3af", letterSpacing: "0.05em", textTransform: "uppercase" }}>Host Controls</div>
                                            <button onClick={() => setRoomLocked(l => { const next = !l; socket?.emit("lock-room", next); return next })} style={{
                                                display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px",
                                                background: roomLocked ? "rgba(245,158,11,0.2)" : "rgba(255,255,255,0.06)",
                                                border: `1px solid ${roomLocked ? "#f59e0b" : "rgba(255,255,255,0.1)"}`,
                                                borderRadius: "12px", color: "white", cursor: "pointer"
                                            }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                    <span style={{ fontSize: "18px" }}>{roomLocked ? "🔒" : "🔓"}</span>
                                                    <span style={{ fontSize: "13px", fontWeight: "600" }}>{roomLocked ? "Room is Locked" : "Room is Unlocked"}</span>
                                                </div>
                                                <span style={{ fontSize: "12px", color: roomLocked ? "#f59e0b" : "#9ca3af" }}>Tap to Toggle</span>
                                            </button>
                                            <button onClick={() => setAiOptimizationEnabled(v => !v)} style={{
                                                display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px",
                                                background: aiOptimizationEnabled ? "rgba(124,58,237,0.2)" : "rgba(255,255,255,0.06)",
                                                border: `1px solid ${aiOptimizationEnabled ? "#a78bfa" : "rgba(255,255,255,0.1)"}`,
                                                borderRadius: "12px", color: "white", cursor: "pointer"
                                            }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                    <span style={{ fontSize: "18px" }}>🚀</span>
                                                    <span style={{ fontSize: "13px", fontWeight: "600" }}>AI Call Optimizer (ARENA)</span>
                                                </div>
                                                <span style={{ fontSize: "12px", color: aiOptimizationEnabled ? "#a78bfa" : "#9ca3af" }}>{aiOptimizationEnabled ? "Active" : "Disabled"}</span>
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}

                            {activeMobileSheet === 'effects' && (
                                <>
                                    <div style={{ fontSize: "12px", fontWeight: "700", color: "#9ca3af", letterSpacing: "0.05em", textTransform: "uppercase" }}>Camera Background</div>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                                        <button onClick={() => setBgMode("none")} style={{
                                            padding: "14px 8px", borderRadius: "12px", cursor: "pointer",
                                            background: bgMode === "none" ? "#3b82f6" : "rgba(255,255,255,0.06)",
                                            border: `1px solid ${bgMode === "none" ? "#60a5fa" : "rgba(255,255,255,0.1)"}`,
                                            color: "white", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px"
                                        }}>
                                            <span style={{ fontSize: "20px" }}>🚫</span>
                                            <span style={{ fontSize: "12px", fontWeight: "600" }}>None</span>
                                        </button>
                                        <button onClick={() => setBgMode("blur")} style={{
                                            padding: "14px 8px", borderRadius: "12px", cursor: "pointer",
                                            background: bgMode === "blur" ? "#3b82f6" : "rgba(255,255,255,0.06)",
                                            border: `1px solid ${bgMode === "blur" ? "#60a5fa" : "rgba(255,255,255,0.1)"}`,
                                            color: "white", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px"
                                        }}>
                                            <span style={{ fontSize: "20px" }}>🌫️</span>
                                            <span style={{ fontSize: "12px", fontWeight: "600" }}>Blur</span>
                                        </button>
                                        <button onClick={() => setBgMode("image")} style={{
                                            padding: "14px 8px", borderRadius: "12px", cursor: "pointer",
                                            background: bgMode === "image" ? "#3b82f6" : "rgba(255,255,255,0.06)",
                                            border: `1px solid ${bgMode === "image" ? "#60a5fa" : "rgba(255,255,255,0.1)"}`,
                                            color: "white", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px"
                                        }}>
                                            <span style={{ fontSize: "20px" }}>🌌</span>
                                            <span style={{ fontSize: "12px", fontWeight: "600" }}>Space</span>
                                        </button>
                                    </div>

                                    <div style={{ fontSize: "12px", fontWeight: "700", color: "#9ca3af", letterSpacing: "0.05em", textTransform: "uppercase", marginTop: "10px" }}>Audio Processing</div>
                                    <button onClick={() => setNoiseReduction(v => !v)} style={{
                                        display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px",
                                        background: noiseReduction ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.06)",
                                        border: `1px solid ${noiseReduction ? "#22c55e" : "rgba(255,255,255,0.1)"}`,
                                        borderRadius: "12px", color: "white", cursor: "pointer"
                                    }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                            <span style={{ fontSize: "20px" }}>🤫</span>
                                            <div>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>Noise Cancellation (Silero VAD)</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>Suppresses keyboard, traffic & background noise</div>
                                            </div>
                                        </div>
                                        <div style={{
                                            width: "44px", height: "24px", borderRadius: "12px",
                                            background: noiseReduction ? "#22c55e" : "#4b5563",
                                            position: "relative", transition: "background 0.2s"
                                        }}>
                                            <div style={{
                                                width: "20px", height: "20px", borderRadius: "50%", background: "white",
                                                position: "absolute", top: "2px",
                                                left: noiseReduction ? "22px" : "2px", transition: "left 0.2s"
                                            }} />
                                        </div>
                                    </button>

                                    <button onClick={() => { setBgMode("none"); setNoiseReduction(false); }} style={{
                                        display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
                                        padding: "12px", borderRadius: "12px", background: "rgba(239,68,68,0.1)",
                                        border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444", cursor: "pointer",
                                        fontSize: "13px", fontWeight: "600", marginTop: "6px"
                                    }}>
                                        <span>🔄</span> Reset All Effects
                                    </button>
                                </>
                            )}

                            {activeMobileSheet === 'apps' && (
                                <>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                                        <button onClick={() => { setActiveSidebarTab("chat"); chat.markRead(); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                            display: "flex", alignItems: "center", gap: "10px", padding: "14px 12px",
                                            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                        }}>
                                            <span style={{ fontSize: "22px" }}>💬</span>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>Meeting Chat</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>{chat.messages.length} messages</div>
                                            </div>
                                            {chat.unreadCount > 0 && <span style={{ background: "#ea4335", color: "white", borderRadius: "50%", padding: "1px 6px", fontSize: "10px", fontWeight: "bold" }}>{chat.unreadCount}</span>}
                                        </button>

                                        <button onClick={() => { setActiveSidebarTab("participants"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                            display: "flex", alignItems: "center", gap: "10px", padding: "14px 12px",
                                            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                        }}>
                                            <span style={{ fontSize: "22px" }}>👥</span>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>People</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>{participants.length || 1} online</div>
                                            </div>
                                        </button>

                                        <button onClick={() => { setActiveSidebarTab("qna"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                            display: "flex", alignItems: "center", gap: "10px", padding: "14px 12px",
                                            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                        }}>
                                            <span style={{ fontSize: "22px" }}>❓</span>
                                            <div>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>Q&A Session</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>Ask questions</div>
                                            </div>
                                        </button>

                                        <button onClick={() => { setActiveSidebarTab("polls"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                            display: "flex", alignItems: "center", gap: "10px", padding: "14px 12px",
                                            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                        }}>
                                            <span style={{ fontSize: "22px" }}>📊</span>
                                            <div>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>Live Polls</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>Interactive vote</div>
                                            </div>
                                        </button>

                                        <button onClick={() => { setActiveSidebarTab("tutor"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                            display: "flex", alignItems: "center", gap: "10px", padding: "14px 12px",
                                            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                        }}>
                                            <span style={{ fontSize: "22px" }}>🤖</span>
                                            <div>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>AI Tutor</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>Smart tutor</div>
                                            </div>
                                        </button>

                                        <button onClick={() => { setActiveSidebarTab("attendance"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                            display: "flex", alignItems: "center", gap: "10px", padding: "14px 12px",
                                            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                        }}>
                                            <span style={{ fontSize: "22px" }}>🎓</span>
                                            <div>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>Attendance</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>Biometric log</div>
                                            </div>
                                        </button>

                                        <button onClick={() => { setActiveSidebarTab("engagement"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                            display: "flex", alignItems: "center", gap: "10px", padding: "14px 12px",
                                            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                        }}>
                                            <span style={{ fontSize: "22px" }}>📈</span>
                                            <div>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>Engage Score</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>Attention trend</div>
                                            </div>
                                        </button>

                                        <button onClick={() => { setShowSummaryModal(true); setActiveMobileSheet(null); }} style={{
                                            display: "flex", alignItems: "center", gap: "10px", padding: "14px 12px",
                                            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                            borderRadius: "12px", color: "white", cursor: "pointer", textAlign: "left"
                                        }}>
                                            <span style={{ fontSize: "22px" }}>📝</span>
                                            <div>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>Meeting Summary</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>Generate AI notes</div>
                                            </div>
                                        </button>
                                    </div>

                                    {isHost && (
                                        <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: "10px", marginTop: "4px", display: "flex", flexDirection: "column", gap: "8px" }}>
                                            <div style={{ fontSize: "11px", fontWeight: "700", color: "#9ca3af", letterSpacing: "0.05em", textTransform: "uppercase" }}>Host Collaboration</div>
                                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                                                <button onClick={() => { setActiveSidebarTab("breakout"); setMobilePanelOpen(true); setActiveMobileSheet(null); }} style={{
                                                    display: "flex", alignItems: "center", gap: "8px", padding: "12px",
                                                    background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                                    borderRadius: "12px", color: "white", cursor: "pointer"
                                                }}>
                                                    <span style={{ fontSize: "18px" }}>🚪</span>
                                                    <span style={{ fontSize: "12px", fontWeight: "600" }}>Breakout Rooms</span>
                                                </button>
                                                <button onClick={() => { setShowWhiteboard(true); setActiveMobileSheet(null); }} style={{
                                                    display: "flex", alignItems: "center", gap: "8px", padding: "12px",
                                                    background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                                    borderRadius: "12px", color: "white", cursor: "pointer"
                                                }}>
                                                    <span style={{ fontSize: "18px" }}>🖍️</span>
                                                    <span style={{ fontSize: "12px", fontWeight: "600" }}>Whiteboard</span>
                                                </button>
                                            </div>
                                            <button onClick={() => { isRecording ? stopRecording() : startRecording(); setActiveMobileSheet(null); }} style={{
                                                display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px",
                                                background: isRecording ? "rgba(239,68,68,0.2)" : "rgba(255,255,255,0.06)",
                                                border: `1px solid ${isRecording ? "#ef4444" : "rgba(255,255,255,0.1)"}`,
                                                borderRadius: "12px", color: "white", cursor: "pointer"
                                            }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                    <span style={{ fontSize: "18px" }}>{isRecording ? "⏹️" : "⏺️"}</span>
                                                    <span style={{ fontSize: "13px", fontWeight: "600" }}>{isRecording ? "Stop Recording" : "Record Meeting"}</span>
                                                </div>
                                                <span style={{ fontSize: "12px", color: isRecording ? "#ef4444" : "#9ca3af" }}>{isRecording ? "Recording in progress" : "Start"}</span>
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}

                            {activeMobileSheet === 'view' && (
                                <>
                                    <button onClick={() => setCaptionsEnabled(v => !v)} style={{
                                        display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px",
                                        background: captionsEnabled ? "rgba(59,130,246,0.15)" : "rgba(255,255,255,0.06)",
                                        border: `1px solid ${captionsEnabled ? "#3b82f6" : "rgba(255,255,255,0.1)"}`,
                                        borderRadius: "12px", color: "white", cursor: "pointer"
                                    }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                            <span style={{ fontSize: "20px" }}>💬</span>
                                            <div>
                                                <div style={{ fontSize: "13px", fontWeight: "600" }}>Live Captions (Whisper AI)</div>
                                                <div style={{ fontSize: "11px", color: "#9ca3af" }}>Local offline speech-to-text transcript</div>
                                            </div>
                                        </div>
                                        <span style={{ color: captionsEnabled ? "#60a5fa" : "#9ca3af", fontSize: "12px", fontWeight: "bold" }}>{captionsEnabled ? "ON" : "OFF"}</span>
                                    </button>

                                    <button onClick={() => { setPinnedId(null); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px",
                                        background: pinnedId === null ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.06)",
                                        border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", color: "white", cursor: "pointer"
                                    }}>
                                        <span style={{ fontSize: "20px" }}>🔠</span>
                                        <div>
                                            <div style={{ fontSize: "13px", fontWeight: "600" }}>Grid View</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Balanced video grid for all participants</div>
                                        </div>
                                    </button>

                                    <button onClick={() => { togglePiP(); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer"
                                    }}>
                                        <span style={{ fontSize: "20px" }}>🪟</span>
                                        <div>
                                            <div style={{ fontSize: "13px", fontWeight: "600" }}>Picture-in-Picture</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Floating video window outside browser</div>
                                        </div>
                                    </button>

                                    <button onClick={() => { toggleFullscreen(); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer"
                                    }}>
                                        <span style={{ fontSize: "20px" }}>{isFullscreen ? "⊡" : "⛶"}</span>
                                        <div>
                                            <div style={{ fontSize: "13px", fontWeight: "600" }}>{isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Maximize meeting screen</div>
                                        </div>
                                    </button>

                                    <button onClick={() => { setShowSettings(true); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer"
                                    }}>
                                        <span style={{ fontSize: "20px" }}>⚙️</span>
                                        <div>
                                            <div style={{ fontSize: "13px", fontWeight: "600" }}>Device Settings</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Camera, microphone and audio outputs</div>
                                        </div>
                                    </button>

                                    <button onClick={() => { setShowInfo(true); setActiveMobileSheet(null); }} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer"
                                    }}>
                                        <span style={{ fontSize: "20px" }}>📋</span>
                                        <div>
                                            <div style={{ fontSize: "13px", fontWeight: "600" }}>Meeting Info & Share Link</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Copy link and meeting credentials</div>
                                        </div>
                                    </button>

                                    <button onClick={() => setTheme(t => t === "dark" ? "light" : "dark")} style={{
                                        display: "flex", alignItems: "center", gap: "12px", padding: "14px 16px",
                                        background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
                                        borderRadius: "12px", color: "white", cursor: "pointer"
                                    }}>
                                        <span style={{ fontSize: "20px" }}>{theme === "dark" ? "☀️" : "🌙"}</span>
                                        <div>
                                            <div style={{ fontSize: "13px", fontWeight: "600" }}>{theme === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme"}</div>
                                            <div style={{ fontSize: "11px", color: "#9ca3af" }}>Toggle application color scheme</div>
                                        </div>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ── Remote incoming scam alert toast ── */}
            {incomingAlert && (
                <div style={{
                    position: "fixed", top: "80px", right: "20px", background: "#7f1212", border: "1px solid #ef4444",
                    borderRadius: "12px", padding: "12px 16px", color: "white", zIndex: 200,
                    boxShadow: "0 8px 32px rgba(239,68,68,0.4)", maxWidth: "300px"
                }}>
                    <div style={{ fontWeight: "bold", fontSize: "13px", marginBottom: "4px" }}>🚨 REMOTE SCAM ALERT</div>
                    <div style={{ fontSize: "12px", color: "#fca5a5" }}>
                        Participant {incomingAlert.participantId.substring(0, 4)} has a risk score of {incomingAlert.riskScore}/100
                    </div>
                    <button onClick={() => setIncomingAlert(null)} style={{ marginTop: "8px", background: "rgba(0,0,0,0.3)", border: "none", color: "white", borderRadius: "6px", padding: "3px 10px", cursor: "pointer", fontSize: "11px" }}>Dismiss</button>
                </div>
            )}
        </div>
    )
}

function CtrlBtn({ onClick, active, title, children, activeColor }: {
    onClick: () => void; active?: boolean; title: string; children: React.ReactNode; activeColor?: string
}) {
    return (
        <button onClick={onClick} title={title} aria-label={title} style={{
            width: "50px", height: "50px", borderRadius: "50%",
            background: active ? (activeColor || "#ea4335") : "#3c4043",
            color: "white", border: "none", display: "flex", alignItems: "center",
            justifyContent: "center", cursor: "pointer", transition: "background 0.2s, transform 0.1s",
            flexShrink: 0
        }}
            onMouseEnter={e => { if (!active) e.currentTarget.style.background = "#4a4d50" }}
            onMouseLeave={e => { if (!active) e.currentTarget.style.background = "#3c4043" }}
            onMouseDown={e => { e.currentTarget.style.transform = "scale(0.92)" }}
            onMouseUp={e => { e.currentTarget.style.transform = "scale(1)" }}
        >
            {children}
        </button>
    )
}

function DropUpMenu({ title, icon, children, badge, onMobileClick }: {
    title: string; icon: React.ReactNode; children: React.ReactNode; badge?: string; onMobileClick?: () => void
}) {
    const [open, setOpen] = useState(false);
    return (
        <div style={{ position: "relative" }} onMouseLeave={() => setOpen(false)}>
            <button 
                onClick={(e) => {
                    if (typeof window !== 'undefined' && window.innerWidth <= 768 && onMobileClick) {
                        e.preventDefault();
                        e.stopPropagation();
                        onMobileClick();
                        return;
                    }
                    setOpen(!open);
                }}
                style={{ 
                    background: open ? "rgba(255,255,255,0.15)" : "transparent",
                    color: "white", border: "none", cursor: "pointer", 
                    display: "flex", flexDirection: "column", alignItems: "center", 
                    justifyContent: "center", gap: "2px", padding: "8px 12px", borderRadius: "8px",
                    transition: "background 0.2s", minWidth: "48px", minHeight: "48px"
                }}
                onMouseEnter={e => { if(!open) e.currentTarget.style.background = "rgba(255,255,255,0.08)" }}
                onMouseLeave={e => { if(!open) e.currentTarget.style.background = "transparent" }}
            >
                <div style={{ fontSize: "20px", position: "relative" }}>
                    {icon}
                    {badge && <span style={{ position: "absolute", top: -4, right: -8, background: "#ef4444", color: "white", fontSize: "9px", padding: "1px 4px", borderRadius: "8px", fontWeight: "bold" }}>{badge}</span>}
                </div>
                <div style={{ fontSize: "11px", color: "#d1d5db", fontWeight: 500, whiteSpace: "nowrap" }}>{title}</div>
            </button>
            {open && (
                <div style={{ 
                    position: "absolute", bottom: "calc(100% + 10px)", left: "50%", transform: "translateX(-50%)", 
                    background: "#1f2937", border: "1px solid #374151", borderRadius: "12px", 
                    padding: "8px", display: "flex", flexDirection: "column", gap: "4px", 
                    minWidth: "180px", zIndex: 200, boxShadow: "0 10px 25px rgba(0,0,0,0.5)" 
                }}>
                    {children}
                </div>
            )}
        </div>
    )
}

function MenuItem({ onClick, icon, label, active, danger }: { onClick: () => void, icon: string, label: string, active?: boolean, danger?: boolean }) {
    return (
        <button onClick={onClick} style={{
            background: active ? (danger ? "#ef4444" : "#3b82f6") : "transparent",
            color: active ? "white" : (danger ? "#ef4444" : "#e5e7eb"),
            border: "none", padding: "8px 12px", borderRadius: "6px",
            display: "flex", alignItems: "center", gap: "10px", cursor: "pointer",
            textAlign: "left", fontSize: "13px", fontWeight: active ? "bold" : "normal",
            transition: "background 0.2s"
        }}
        onMouseEnter={e => { if(!active) e.currentTarget.style.background = danger ? "#ef444420" : "#374151" }}
        onMouseLeave={e => { if(!active) e.currentTarget.style.background = "transparent" }}>
            <span style={{ fontSize: "16px" }}>{icon}</span> {label}
        </button>
    )
}
