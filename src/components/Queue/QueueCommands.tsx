import React, { useState, useEffect, useRef } from "react"
import { createPortal } from 'react-dom'
import { LogOut, Mic, MicOff, MessageSquare, Settings, HelpCircle, X, Volume2 } from "lucide-react"
import MarkdownRenderer from "../ui/MarkdownRenderer"

interface QueueCommandsProps {
  onTooltipVisibilityChange: (visible: boolean, height: number) => void
  screenshots: Array<{ path: string; preview: string }>
  onChatToggle: () => void
  onSettingsToggle: () => void
  onAudioVisibilityChange?: (visible: boolean, height: number, width: number) => void
}

const QueueCommands: React.FC<QueueCommandsProps> = ({
  onTooltipVisibilityChange,
  screenshots,
  onChatToggle,
  onSettingsToggle,
  onAudioVisibilityChange
}) => {
  const [isTooltipVisible, setIsTooltipVisible] = useState(false)
  const tooltipRef = useRef<HTMLDivElement>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
  const [audioResult, setAudioResult] = useState<string | null>(null)
  const audioModalRef = useRef<HTMLDivElement | null>(null)
  const [presets, setPresets] = useState<string[]>([])
  const [presetsLoading, setPresetsLoading] = useState(false)
  const [presetAnswerLoading, setPresetAnswerLoading] = useState(false)
  const presetsModalRef = useRef<HTMLDivElement | null>(null)
  const [presetsPos, setPresetsPos] = useState<{ left: number; top: number } | null>(null)
  const chunks = useRef<Blob[]>([])
  // Only generate presets when the audio was recorded from the top-bar recorder
  const allowPresetsRef = useRef(false)

  useEffect(() => {
    let tooltipHeight = 0
    if (tooltipRef.current && isTooltipVisible) {
      tooltipHeight = tooltipRef.current.offsetHeight + 10
    }
    onTooltipVisibilityChange(isTooltipVisible, tooltipHeight)
  }, [isTooltipVisible])

  // Notify parent when audio modal opens/closes and provide size
  useEffect(() => {
    const notify = () => {
      if (audioModalRef.current) {
        const h = audioModalRef.current.offsetHeight
        const w = audioModalRef.current.offsetWidth
        // Add a visual gap (32px) so the chat interface doesn't sit flush against the overlay
        const gap = 32
        onAudioVisibilityChange?.(true, h + gap, w)
      } else {
        onAudioVisibilityChange?.(false, 0, 0)
      }
    }

    notify()

    let ro: ResizeObserver | null = null
    if (audioModalRef.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => notify())
      ro.observe(audioModalRef.current)
    }

    return () => {
      ro?.disconnect()
    }
  }, [audioResult])

  // Compute presets modal position so it floats to the right of the audio modal (not used when combined container is active, but kept for compatibility)
  useEffect(() => {
    const updatePos = () => {
      const audioEl = audioModalRef.current
      if (!audioEl || presets.length === 0) {
        setPresetsPos(null)
        return
      }

      const rect = audioEl.getBoundingClientRect()
      const scrollX = window.scrollX || window.pageXOffset || 0
      const scrollY = window.scrollY || window.pageYOffset || 0

      const leftCandidate = rect.right + 12 + scrollX
      const topCandidate = rect.top + scrollY

      const viewportWidth = window.innerWidth
      const presetsWidth = (presetsModalRef.current?.offsetWidth) || 300
      let finalLeft = leftCandidate
      if (finalLeft + presetsWidth + 16 > viewportWidth) {
        finalLeft = Math.max(rect.left - presetsWidth - 12 + scrollX, 8)
      }

      // Slightly center vertically next to the audio modal
      setPresetsPos({ left: finalLeft, top: Math.max(topCandidate + 12, 8) })
    }

    updatePos()
    window.addEventListener('resize', updatePos)
    let ro: ResizeObserver | null = null
    if (audioModalRef.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => updatePos())
      ro.observe(audioModalRef.current)
    }
    return () => {
      window.removeEventListener('resize', updatePos)
      ro?.disconnect()
    }
  }, [presets, audioResult])

  // When we get an audio result, ask the LLM to suggest follow-up questions (presets)
  useEffect(() => {
    let cancelled = false
    const generatePresets = async () => {
      // Only generate presets if audioResult exists and the recording came from the top-bar recorder
      if (!audioResult || !allowPresetsRef.current) {
        setPresets([])
        return
      }

      setPresetsLoading(true)
      try {
        const prompt = `You are an assistant that prepares follow-up questions. Given this audio transcription or analysis:\n\n${audioResult}\n\nReturn a JSON array of 4 concise follow-up questions a user might ask next about this audio. Only return valid JSON array.`
        const response = await window.electronAPI.invoke('gemini-chat', prompt)

        if (cancelled) return

        // Try to parse JSON first. The LLM sometimes returns JSON as a string or wrapped.
        let parsed: string[] = []
        try {
          const maybe = JSON.parse(response)
          if (Array.isArray(maybe)) {
            parsed = maybe.map((it: any) => String(it).trim())
          } else if (typeof maybe === 'string') {
            parsed = maybe.split(/\r?\n/).map((l: string) => l.trim()).filter(Boolean)
          }
        } catch (e) {
          const arrayMatch = response.match(/\[(?:.|\n)*\]/m)
          if (arrayMatch) {
            try {
              const arr = JSON.parse(arrayMatch[0])
              if (Array.isArray(arr)) parsed = arr.map((it: any) => String(it).trim())
            } catch (e) {
              // ignore
            }
          }
          if (parsed.length === 0) {
            parsed = response
              .split(/\r?\n/)
              .map((l: string) => l.replace(/^\d+\.|^\-\s*/,'').trim())
              .filter((l: string) => l.length > 0)
          }
        }

        parsed = parsed.map(p => p.replace(/^"|"$/g, '').trim()).filter(Boolean)
        setPresets(parsed.slice(0, 6).map(p => p.length > 240 ? p.slice(0, 237) + '...' : p))
      } catch (err) {
        console.error('Failed to generate presets:', err)
        setPresets([])
      } finally {
        if (!cancelled) setPresetsLoading(false)
      }
    }

    generatePresets()
    return () => { cancelled = true }
  }, [audioResult])

  // Handle clicking a preset: ask the LLM and show the answer in the audio modal
  const handlePresetClick = async (preset: string) => {
    try {
      setPresetAnswerLoading(true)
      const response = await window.electronAPI.invoke('gemini-chat', preset)
      setAudioResult(response)
    } catch (err) {
      console.error('Error getting preset answer:', err)
    } finally {
      setPresetAnswerLoading(false)
    }
  }

  // Ensure presets panel can scroll even when overlayed: stop wheel/touch propagation so scrolling happens inside the panel
  useEffect(() => {
    const el = presetsModalRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      // Prevent the wheel event from bubbling to the window which may prevent inner scroll
      e.stopPropagation()
    }
    const onTouch = (e: TouchEvent) => {
      e.stopPropagation()
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchmove', onTouch, { passive: false })

    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchmove', onTouch)
    }
  }, [presets.length])

  const handleMouseEnter = () => setIsTooltipVisible(true)
  const handleMouseLeave = () => setIsTooltipVisible(false)

  const handleRecordClick = async () => {
    if (!isRecording) {
      try {
        // Mark that this recording should generate presets when finished
        allowPresetsRef.current = true
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        const recorder = new MediaRecorder(stream)
        recorder.ondataavailable = (e) => chunks.current.push(e.data)
        recorder.onstop = async () => {
          const blob = new Blob(chunks.current, { type: chunks.current[0]?.type || 'audio/webm' })
          chunks.current = []
          const reader = new FileReader()
          reader.onloadend = async () => {
            const base64Data = (reader.result as string).split(',')[1]
            try {
              const result = await window.electronAPI.analyzeAudioFromBase64(base64Data, blob.type)
              setAudioResult(result.text)
            } catch (err) {
              setAudioResult('Audio analysis failed.')
            }
          }
          reader.readAsDataURL(blob)
        }
        setMediaRecorder(recorder)
        recorder.start()
        setIsRecording(true)
      } catch (err) {
        setAudioResult('Could not start recording.')
      }
    } else {
      mediaRecorder?.stop()
      setIsRecording(false)
      setMediaRecorder(null)
    }
  }

  // When audio modal is closed, ensure we don't generate presets from other sources
  const closeAudioModal = () => {
    setAudioResult(null)
    setPresets([])
    allowPresetsRef.current = false
  }

  return (
    <div className="w-fit">
      <div className="text-xs text-white/90 liquid-glass-bar py-1 px-4 flex items-center justify-center gap-4 draggable-area">
        {/* Show/Hide */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] leading-none">Show/Hide</span>
          <div className="flex gap-1">
            <button className="bg-white/10 hover:bg-white/20 transition-colors rounded-md px-1.5 py-1 text-[11px] leading-none text-white/70">⌘</button>
            <button className="bg-white/10 hover:bg-white/20 transition-colors rounded-md px-1.5 py-1 text-[11px] leading-none text-white/70">B</button>
          </div>
        </div>

        {/* Solve Command */}
        {screenshots.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] leading-none">Solve</span>
            <div className="flex gap-1">
              <button className="bg-white/10 hover:bg-white/20 transition-colors rounded-md px-1.5 py-1 text-[11px] leading-none text-white/70">⌘</button>
              <button className="bg-white/10 hover:bg-white/20 transition-colors rounded-md px-1.5 py-1 text-[11px] leading-none text-white/70">↵</button>
            </div>
          </div>
        )}

        {/* Voice Recording Button */}
        <div className="flex items-center gap-2">
          <button
            className={`bg-white/10 hover:bg-white/20 transition-colors rounded-md px-2 py-1 text-[11px] leading-none text-white/70 flex items-center gap-1 ${isRecording ? 'bg-red-500/70 hover:bg-red-500/90' : ''}`}
            onClick={handleRecordClick}
            type="button"
          >
            {isRecording ? (
              <>
                <MicOff size={14} />
                <span className="animate-pulse">Stop</span>
              </>
            ) : (
              <>
                <Mic size={14} />
                <span>Record</span>
              </>
            )}
          </button>
        </div>

        {/* Chat Button */}
        <div className="flex items-center gap-2">
          <button
            className="bg-white/10 hover:bg-white/20 transition-colors rounded-md px-2 py-1 text-[11px] leading-none text-white/70 flex items-center gap-1"
            onClick={onChatToggle}
            type="button"
          >
            <MessageSquare size={14} />
            <span>Chat</span>
          </button>
        </div>

        {/* Settings Button */}
        <div className="flex items-center gap-2">
          <button
            className="bg-white/10 hover:bg-white/20 transition-colors rounded-md px-2 py-1 text-[11px] leading-none text-white/70 flex items-center gap-1"
            onClick={onSettingsToggle}
            type="button"
          >
            <Settings size={14} />
            <span>Models</span>
          </button>
        </div>

        {/* Question mark with tooltip */}
        <div className="relative inline-block" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
          <div className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-colors flex items-center justify-center cursor-help z-10">
            <HelpCircle size={14} className="text-white/70" />
          </div>

          {isTooltipVisible && (
            <div ref={tooltipRef} className="absolute top-full right-0 mt-2 w-80">
              <div className="p-3 text-xs bg-black/80 backdrop-blur-md rounded-lg border border-white/10 text-white/90 shadow-lg">
                <div className="space-y-4">
                  <h3 className="font-medium truncate">Keyboard Shortcuts</h3>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="truncate">Toggle Window</span>
                        <div className="flex gap-1 flex-shrink-0">
                          <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">⌘</span>
                          <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">B</span>
                        </div>
                      </div>
                      <p className="text-[10px] leading-relaxed text-white/70 truncate">Show or hide this window.</p>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="truncate">Take Screenshot</span>
                        <div className="flex gap-1 flex-shrink-0">
                          <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">⌘</span>
                          <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">H</span>
                        </div>
                      </div>
                      <p className="text-[10px] leading-relaxed text-white/70 truncate">Take a screenshot of the problem description. The tool will extract and analyze the problem. The 5 latest screenshots are saved.</p>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="truncate">Solve Problem</span>
                        <div className="flex gap-1 flex-shrink-0">
                          <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">⌘</span>
                          <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px] leading-none">↵</span>
                        </div>
                      </div>
                      <p className="text-[10px] leading-relaxed text-white/70 truncate">Generate a solution based on the current problem.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mx-2 h-4 w-px bg-white/20" />

        <button className="text-red-500/70 hover:text-red-500/90 transition-colors hover:cursor-pointer" title="Sign Out" onClick={() => window.electronAPI.quitApp()}>
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* Combined fixed container for Audio result and Presets (side-by-side) rendered via portal to avoid clipping */}
      {audioResult && typeof document !== 'undefined' && createPortal(
        <div className="fixed left-4 z-90 pointer-events-none" style={{ top: '64px', maxHeight: 'calc(100vh - 80px)' }}>
          <div className="flex gap-3 pointer-events-auto items-start">
            {/* Audio panel (restore scrolling, limit height) */}
        <div ref={audioModalRef} role="dialog" aria-modal="false" aria-label="Audio result" className="glass-modal glass-modal--frosted p-4 w-[360px] pointer-events-auto relative max-h-[360px] overflow-auto hide-scrollbar rounded-lg">
          <button onClick={closeAudioModal} className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-500/80 hover:bg-red-600/90 transition-all" aria-label="Close audio result"><X size={14} className="text-white" /></button>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/20"><Volume2 size={18} className="text-blue-600" /><span className="text-sm font-semibold text-gray-800">Audio Result</span></div>
              <div className="text-sm text-gray-800 max-h-[320px] overflow-auto hide-scrollbar"><MarkdownRenderer content={audioResult} /></div>
            </div>

            {/* Presets panel - now slimmer and same frosted background as audio */}
            {presets.length > 0 && (
              <div ref={presetsModalRef} className="glass-modal glass-modal--frosted p-3 w-[240px] max-h-[280px] overflow-y-auto hide-scrollbar shadow-2xl pointer-events-auto rounded-lg">
                <div className="flex items-center justify-between mb-2"><h4 className="text-sm font-semibold text-gray-800">Suggested Follow-ups</h4><button onClick={() => setPresets([])} className="text-xs text-gray-500 hover:text-gray-700" aria-label="Close follow-ups">Close</button></div>
                <div className="flex flex-col gap-2 pr-1">
                  {presetsLoading && <div className="text-xs text-gray-500">Generating…</div>}
                  {presets.map((p, idx) => (
                    <div
                      key={idx}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter') handlePresetClick(p) }}
                      onClick={() => handlePresetClick(p)}
                      className="text-sm text-left px-3 py-2 rounded-md bg-white/6 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer border border-white/6"
                      aria-label={`Follow-up: ${p}`}
                    >
                      <div className="block">{p}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

export default QueueCommands