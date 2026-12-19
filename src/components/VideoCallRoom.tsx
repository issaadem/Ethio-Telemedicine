"use client"
import { useEffect, useRef, useState } from "react"
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoTrack,
  useLocalParticipant,
  useRemoteParticipants,
  useRoomContext,
  useTracks,
} from "@livekit/components-react"
import { DisconnectReason, Track } from "livekit-client"
import { Mic, MicOff, Video, VideoOff, PhoneOff } from "lucide-react"
import { supabase } from "@/lib/supabase"

interface VideoCallRoomProps {
  roomId: string
  displayName: string
  onCallEnd?: () => void
}

function CallStage({ displayName, onLeave }: { displayName: string; onLeave: () => void }) {
  const room = useRoomContext()
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant()
  const remoteParticipants = useRemoteParticipants()
  const tracks = useTracks([Track.Source.Camera])
  const remoteTrack = tracks.find((t) => !t.participant.isLocal)
  const localTrack = tracks.find((t) => t.participant.isLocal)
  const remoteVideoOn = !!remoteTrack && !remoteTrack.publication?.isMuted

  return (
    <div className="relative w-full h-full bg-neutral-900 text-white overflow-hidden">
      {remoteVideoOn && remoteTrack ? (
        <VideoTrack trackRef={remoteTrack} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center px-6 text-center text-white/70">
          {remoteParticipants.length === 0 ? "Waiting for the other person to join..." : "Their camera is off"}
        </div>
      )}

      <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] w-28 h-40 md:w-40 md:h-56 rounded-2xl overflow-hidden bg-neutral-800 border border-white/20">
        {isCameraEnabled && localTrack ? (
          <VideoTrack
            trackRef={localTrack}
            className="w-full h-full object-cover"
            style={{ transform: "scaleX(-1)" }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-white/60">Camera off</div>
        )}
        <span className="absolute bottom-1 left-2 right-2 truncate text-xs text-white/80">{displayName}</span>
      </div>

      <div className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex items-center gap-3 card px-4 py-3">
        <button
          onClick={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
          aria-label={isMicrophoneEnabled ? "Mute microphone" : "Unmute microphone"}
          className={`btn-animated w-11 h-11 flex items-center justify-center rounded-full ${!isMicrophoneEnabled ? "bg-accent text-white" : "bg-tile text-ink"}`}
        >
          {!isMicrophoneEnabled ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-primary" />}
        </button>
        <button
          onClick={() => localParticipant.setCameraEnabled(!isCameraEnabled)}
          aria-label={isCameraEnabled ? "Turn camera off" : "Turn camera on"}
          className={`btn-animated w-11 h-11 flex items-center justify-center rounded-full ${!isCameraEnabled ? "bg-accent text-white" : "bg-tile text-ink"}`}
        >
          {!isCameraEnabled ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5 text-primary" />}
        </button>
        <button
          onClick={() => {
            onLeave()
            room.disconnect()
          }}
          aria-label="End call"
          className="btn-animated w-11 h-11 flex items-center justify-center rounded-full bg-danger hover:bg-danger-dark text-white"
        >
          <PhoneOff className="w-5 h-5" />
        </button>
      </div>
    </div>
  )
}

export default function VideoCallRoom({ roomId, displayName, onCallEnd }: VideoCallRoomProps) {
  const [connection, setConnection] = useState<{ token: string; url: string } | null>(null)
  const [error, setError] = useState("")
  const [mediaProblem, setMediaProblem] = useState(false)
  const userLeft = useRef(false)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      try {
        if (!session) throw new Error("You must be logged in to join the call")
        const res = await fetch("/api/call-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ appointmentId: roomId }),
        })
        const json = await res.json().catch(() => null)
        if (!res.ok || !json?.token) throw new Error(json?.error || "Could not join the call")
        if (active) setConnection({ token: json.token, url: json.url })
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not join the call")
      }
    })
    return () => {
      active = false
    }
  }, [roomId])

  function handleDisconnected(reason?: DisconnectReason) {
    if (userLeft.current || (reason !== undefined && reason !== DisconnectReason.CLIENT_INITIATED)) {
      onCallEnd?.()
    }
  }

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center px-6">
        <div className="card p-8 max-w-md text-center">
          <p className="font-semibold mb-2">Unable to join the call</p>
          <p className="text-sm text-ink/60">{error}</p>
        </div>
      </div>
    )
  }

  if (!connection) {
    return (
      <div className="w-full h-full flex items-center justify-center text-ink/60">Connecting to your call...</div>
    )
  }

  return (
    <div className="relative w-full h-full">
      {mediaProblem && (
        <div className="absolute top-4 left-4 right-44 z-10 card px-4 py-3 text-sm">
          Allow camera and microphone access in your browser so the other person can see and hear you.
        </div>
      )}
      <LiveKitRoom
        serverUrl={connection.url}
        token={connection.token}
        connect={true}
        audio={true}
        video={true}
        onDisconnected={handleDisconnected}
        onMediaDeviceFailure={() => setMediaProblem(true)}
        className="w-full h-full"
      >
        <CallStage
          displayName={displayName}
          onLeave={() => {
            userLeft.current = true
          }}
        />
        <RoomAudioRenderer />
      </LiveKitRoom>
    </div>
  )
}