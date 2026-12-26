import { PrismaClient } from "@prisma/client"

function buildDatabaseUrl(): string | undefined {
    const raw = process.env.DATABASE_URL?.trim()
    if (!raw) return undefined
    try {
        const url = new URL(raw)
        if (!url.searchParams.has("connect_timeout")) {
            url.searchParams.set("connect_timeout", "30")
        }
        if (!url.searchParams.has("pool_timeout")) {
            url.searchParams.set("pool_timeout", "30")
        }
        return url.toString()
    } catch {
        return raw
    }
}

const resolvedUrl = buildDatabaseUrl()

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined
}

export const prisma =
    globalForPrisma.prisma ??
    new PrismaClient({
        ...(resolvedUrl ? { datasources: { db: { url: resolvedUrl } } } : {}),
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    })

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma
}
