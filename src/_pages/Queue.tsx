import React, { useState, useEffect, useRef } from "react"
import { useQuery } from "react-query"
import ScreenshotQueue from "../components/Queue/ScreenshotQueue"
import {
  Toast,
  ToastTitle,
  ToastDescription,
  ToastVariant,
  ToastMessage
} from "../components/ui/toast"
import QueueCommands from "../components/Queue/QueueCommands"
import ModelSelector from "../components/ui/ModelSelector"
import MarkdownRenderer from "../components/ui/MarkdownRenderer"
import AudioOutputModal from "../components/ui/AudioOutputModal"
import { Plus, Send, StopCircle } from "lucide-react"

interface QueueProps {
  setView: React.Dispatch<React.SetStateAction<"queue" | "solutions" | "debug">>
}

const Queue: React.FC<QueueProps> = ({ setView }) => {
  const [toastOpen, setToastOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<ToastMessage>({
    title: "",
    description: "",
    variant: "neutral"
  })

  const [isTooltipVisible, setIsTooltipVisible] = useState(false)
  const [tooltipHeight, setTooltipHeight] = useState(0)
  const contentRef = useRef<HTMLDivElement>(null)

  const [chatInput, setChatInput] = useState("")
  const [chatMessages, setChatMessages] = useState<{role: "user"|"gemini", text: string}[]>([])
  const [chatLoading, setChatLoading] = useState(false)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const chatInputRef = useRef<HTMLInputElement>(null)
  
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [currentModel, setCurrentModel] = useState<{ provider: string; model: string }>({ provider: "gemini", model: "gemini-2.0-flash" })

  // Ask/Act mode toggle
  const [isActMode, setIsActMode] = useState(false)

  // Audio output modals state
  const [audioModals, setAudioModals] = useState<Array<{ id: string; content: string; timestamp: number }>>([])

  const barRef = useRef<HTMLDivElement>(null)

  const { data: screenshots = [], refetch } = useQuery<Array<{ path: string; preview: string }>, Error>(
    ["screenshots"],
    async () => {
      try {
        const existing = await window.electronAPI.getScreenshots()
        return existing
      } catch (error) {
        console.error("Error loading screenshots:", error)
        showToast("Error", "Failed to load existing screenshots", "error")
        return []
      }
    },
    {
      staleTime: Infinity,
      cacheTime: Infinity,
      refetchOnWindowFocus: true,
      refetchOnMount: true
    }
  )

  const showToast = (
    title: string,
    description: string,
    variant: ToastVariant
  ) => {
    setToastMessage({ title, description, variant })
    setToastOpen(true)
  }

  const handleDeleteScreenshot = async (index: number) => {
    const screenshotToDelete = screenshots[index]

    try {
      const response = await window.electronAPI.deleteScreenshot(
        screenshotToDelete.path
      )

      if (response.success) {
        refetch()
      } else {
        console.error("Failed to delete screenshot:", response.error)
        showToast("Error", "Failed to delete the screenshot file", "error")
      }
    } catch (error) {
      console.error("Error deleting screenshot:", error)
    }
  }

  const handleChatSend = async () => {
    if (!chatInput.trim()) return
    
    const userMessage = chatInput.trim()
    setChatMessages((msgs) => [...msgs, { role: "user", text: userMessage }])
    setChatLoading(true)
    setIsProcessing(true)
    setChatInput("")
    
    try {
      let response: string
      
      if (isActMode) {
        // Act mode: Send with computer-use agent instruction
        const actPrompt = `[COMPUTER-USE AGENT MODE] Execute the following command/task using available tools and Python libraries. Provide the result:\n\n${userMessage}`
        response = await window.electronAPI.invoke("gemini-chat", actPrompt)
      } else {
        // Ask mode: Normal chat
        response = await window.electronAPI.invoke("gemini-chat", userMessage)
      }
      
      setChatMessages((msgs) => [...msgs, { role: "gemini", text: response }])
    } catch (err) {
      setChatMessages((msgs) => [...msgs, { role: "gemini", text: "Error: " + String(err) }])
    } finally {
      setChatLoading(false)
      setIsProcessing(false)
    }
  }

  const handleStopProcessing = () => {
    setIsProcessing(false)
    setChatLoading(false)
    setChatMessages((msgs) => [...msgs, { role: "gemini", text: "Processing stopped by user." }])
  }

  const handleResetChat = () => {
    setChatMessages([])
    setChatInput("")
    showToast("Chat Reset", "Conversation cleared. Starting fresh!", "neutral")
  }

  useEffect(() => {
    const updateDimensions = () => {
      if (!contentRef.current) return
      const height = contentRef.current.scrollHeight
      const width = contentRef.current.scrollWidth
      window.electronAPI?.updateContentDimensions({ width, height })
    }

    const resizeObserver = new ResizeObserver(updateDimensions)
    if (contentRef.current) {
      resizeObserver.observe(contentRef.current)
    }
    updateDimensions()

    const cleanupFunctions = [
      window.electronAPI.onScreenshotTaken(() => refetch()),
      window.electronAPI.onResetView(() => refetch()),
      window.electronAPI.onSolutionError((error: string) => {
        showToast(
          "Processing Failed",
          "There was an error processing your screenshots.",
          "error"
        )
        setView("queue")
        console.error("Processing error:", error)
      }),
      window.electronAPI.onProcessingNoScreenshots(() => {
        showToast(
          "No Screenshots",
          "There are no screenshots to process.",
          "neutral"
        )
      })
    ]

    return () => {
      resizeObserver.disconnect()
      cleanupFunctions.forEach((cleanup) => cleanup())
    }
  }, [isTooltipVisible, tooltipHeight])

  // Seamless screenshot-to-LLM flow
  useEffect(() => {
    const unsubscribe = window.electronAPI.onScreenshotTaken(async (data) => {
      await refetch();
      setChatLoading(true);
      try {
        const latest = data?.path || (Array.isArray(data) && data.length > 0 && data[data.length - 1]?.path);
        if (latest) {
          const response = await window.electronAPI.invoke("analyze-image-file", latest);
          setChatMessages((msgs) => [...msgs, { role: "gemini", text: response.text }]);
        }
      } catch (err) {
        setChatMessages((msgs) => [...msgs, { role: "gemini", text: "Error: " + String(err) }]);
      } finally {
        setChatLoading(false);
      }
    });
    return () => {
      unsubscribe && unsubscribe();
    };
  }, [refetch]);

  const handleTooltipVisibilityChange = (visible: boolean, height: number) => {
    setIsTooltipVisible(visible)
    setTooltipHeight(height)
  }

  const handleChatToggle = () => {
    setIsChatOpen(!isChatOpen)
  }

  const handleSettingsToggle = () => {
    setIsSettingsOpen(!isSettingsOpen)
  }

  const handleModelChange = (provider: "ollama" | "gemini", model: string) => {
    setCurrentModel({ provider, model })
    const modelName = provider === "ollama" ? model : "Gemini 2.0 Flash"
    setChatMessages((msgs) => [...msgs, { 
      role: "gemini", 
      text: `🔄 Switched to ${provider === "ollama" ? "🏠" : "☁️"} ${modelName}. Ready for your questions!` 
    }])
  }

  const handleCloseAudioModal = (id: string) => {
    setAudioModals((modals) => modals.filter((modal) => modal.id !== id))
  }

  return (
    <div
      ref={barRef}
      style={{
        position: "relative",
        width: "100%",
        pointerEvents: "auto"
      }}
      className="select-none"
    >
      <div className="bg-transparent w-full">
        <div className="px-2 py-1">
          <Toast
            open={toastOpen}
            onOpenChange={setToastOpen}
            variant={toastMessage.variant}
            duration={3000}
          >
            <ToastTitle>{toastMessage.title}</ToastTitle>
            <ToastDescription>{toastMessage.description}</ToastDescription>
          </Toast>
          <div className="w-fit">
            <QueueCommands
              screenshots={screenshots}
              onTooltipVisibilityChange={handleTooltipVisibilityChange}
              onChatToggle={handleChatToggle}
              onSettingsToggle={handleSettingsToggle}
            />
          </div>
          {/* Conditional Settings Interface */}
          {isSettingsOpen && (
            <div className="mt-4 w-full mx-auto">
              <ModelSelector onModelChange={handleModelChange} onChatOpen={() => setIsChatOpen(true)} />
            </div>
          )}
          
          {/* Conditional Chat Interface */}
          {isChatOpen && (
            <div className="mt-4 w-full mx-auto liquid-glass chat-container p-4 flex flex-col">
              {/* Chat Header with Reset and Mode Toggle */}
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/20">
                <div className="flex items-center gap-3">
                  {/* Reset Button */}
                  <button
                    onClick={handleResetChat}
                    className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 border border-white/30 flex items-center justify-center transition-all duration-200 backdrop-blur-sm shadow-lg"
                    title="Start new conversation"
                  >
                    <Plus size={16} className="text-gray-700" />
                  </button>
                  
                  {/* Ask/Act Toggle */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-700 font-medium">
                      {isActMode ? "Act" : "Ask"}
                    </span>
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={isActMode}
                        onChange={(e) => setIsActMode(e.target.checked)}
                      />
                      <span className="toggle-slider"></span>
                    </label>
                    <span className="text-xs text-gray-500">
                      {isActMode ? "Agent Mode" : "Chat Mode"}
                    </span>
                  </div>
                </div>
                
                {/* Stop Button */}
                {isProcessing && (
                  <button
                    onClick={handleStopProcessing}
                    className="p-1.5 rounded-lg bg-red-500/70 hover:bg-red-500/90 border border-red-400/60 flex items-center gap-1 transition-all duration-200 backdrop-blur-sm shadow-lg"
                  >
                    <StopCircle size={14} className="text-white" />
                    <span className="text-xs text-white">Stop</span>
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto mb-3 p-3 rounded-lg bg-white/10 backdrop-blur-md max-h-64 min-h-[120px] glass-content border border-white/20 shadow-lg">
                {chatMessages.length === 0 ? (
                  <div className="text-sm text-gray-600 text-center mt-8">
                    💬 Chat with {currentModel.provider === "ollama" ? "🏠" : "☁️"} {currentModel.model}
                    <br />
                    <span className="text-xs text-gray-500">Take a screenshot (Cmd+H) for automatic analysis</span>
                    <br />
                    <span className="text-xs text-gray-500">Click ⚙️ Models to switch AI providers</span>
                    <br />
                    <span className="text-xs text-gray-500 mt-2 block">
                      {isActMode ? "🤖 Agent Mode: Execute commands with Python" : "💭 Chat Mode: Ask questions"}
                    </span>
                  </div>
                ) : (
                  chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`w-full flex ${msg.role === "user" ? "justify-end" : "justify-start"} mb-3`}
                    >
                      <div
                        className={`max-w-[80%] px-3 py-1.5 rounded-xl text-xs shadow-md backdrop-blur-sm border ${
                          msg.role === "user" 
                            ? "bg-gray-700/80 text-gray-100 ml-12 border-gray-600/40" 
                            : "bg-white/85 text-gray-700 mr-12 border-gray-200/50"
                        }`}
                        style={{ wordBreak: "break-word", lineHeight: "1.4" }}
                      >
                        <MarkdownRenderer content={msg.text} />
                      </div>
                    </div>
                  ))
                )}
                {chatLoading && (
                  <div className="flex justify-start mb-3">
                    <div className="bg-white/85 text-gray-600 px-3 py-1.5 rounded-xl text-xs backdrop-blur-sm border border-gray-200/50 shadow-md mr-12">
                      <span className="inline-flex items-center">
                        <span className="animate-pulse text-gray-400">●</span>
                        <span className="animate-pulse animation-delay-200 text-gray-400">●</span>
                        <span className="animate-pulse animation-delay-400 text-gray-400">●</span>
                        <span className="ml-2">{currentModel.model} is replying...</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
              <form
                className="flex gap-2 items-center glass-content"
                onSubmit={e => {
                  e.preventDefault();
                  handleChatSend();
                }}
              >
                <input
                  ref={chatInputRef}
                  className="flex-1 rounded-lg px-3 py-2 bg-white/25 backdrop-blur-md text-gray-800 placeholder-gray-500 text-xs focus:outline-none focus:ring-1 focus:ring-gray-400/60 border border-white/40 shadow-lg transition-all duration-200"
                  placeholder={isActMode ? "Enter command to execute..." : "Type your message..."}
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  disabled={chatLoading}
                />
                <button
                  type="submit"
                  className="p-2 rounded-lg bg-gray-600/80 hover:bg-gray-700/80 border border-gray-500/60 flex items-center justify-center transition-all duration-200 backdrop-blur-sm shadow-lg disabled:opacity-50"
                  disabled={chatLoading || !chatInput.trim()}
                  tabIndex={-1}
                  aria-label="Send"
                >
                  <Send size={16} className="text-white" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Audio Output Modals */}
      {audioModals.map((modal) => (
        <AudioOutputModal
          key={modal.id}
          isOpen={true}
          onClose={() => handleCloseAudioModal(modal.id)}
          content={modal.content}
          timestamp={modal.timestamp}
        />
      ))}
    </div>
  )
}

export default Queue