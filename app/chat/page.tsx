"use client";

import { Fragment, useMemo, useRef, useState, useEffect } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import Link from "next/link";
import { getUploadedFilesAction } from "@/app/upload/actions";
import {
  FileText,
  Upload,
  Plus,
  MessageSquare,
  ChevronRight,
  Database,
  Trash2,
  Sparkles,
} from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Response } from "@/components/ai-elements/response";
import { Loader } from "@/components/ai-elements/loader";
import { Button } from "@/components/ui/button";

export default function RAGChatBot() {
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [isLoadingFiles, setIsLoadingFiles] = useState(true);
  const previousSelectedFileRef = useRef<string | null>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: {
          filename: selectedFile || undefined,
        },
      }),
    [selectedFile]
  );

  // Initialize useChat with the active file scoped to each chat instance.
  const { messages, sendMessage, status, setMessages, stop } = useChat({
    id: selectedFile ?? "default-chat",
    transport,
  });
  const latestMessagesRef = useRef(messages);

  // Fetch uploaded files on mount
  useEffect(() => {
    async function loadFiles() {
      setIsLoadingFiles(true);
      try {
        const uploadedFiles = await getUploadedFilesAction();
        setFiles(uploadedFiles);
        if (uploadedFiles.length > 0) {
          setSelectedFile(uploadedFiles[0]);
        }
      } catch (err) {
        console.error("Failed to load uploaded files:", err);
      } finally {
        setIsLoadingFiles(false);
      }
    }
    loadFiles();
  }, []);

  useEffect(() => {
    latestMessagesRef.current = messages;
  }, [messages]);

  // Load chat history from localStorage when the selected file changes.
  useEffect(() => {
    const previousFile = previousSelectedFileRef.current;
    const currentMessages = latestMessagesRef.current;

    if (previousFile && previousFile !== selectedFile) {
      if (currentMessages.length > 0) {
        localStorage.setItem(`chat-history-${previousFile}`, JSON.stringify(currentMessages));
      }
    }

    previousSelectedFileRef.current = selectedFile;
    stop();
    setMessages([]);
    setInput("");

    if (!selectedFile) {
      return;
    }

    const saved = localStorage.getItem(`chat-history-${selectedFile}`);
    if (saved) {
      try {
        setMessages(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse saved chat history:", e);
        setMessages([]);
      }
    }
  }, [selectedFile, setMessages, stop]);

  // Save chat history to localStorage when messages change.
  useEffect(() => {
    if (selectedFile && messages.length > 0) {
      localStorage.setItem(`chat-history-${selectedFile}`, JSON.stringify(messages));
    }
  }, [messages, selectedFile]);

  // Clear history for the current selected file
  const handleClearHistory = () => {
    if (selectedFile) {
      localStorage.removeItem(`chat-history-${selectedFile}`);
      setMessages([]);
    }
  };

  const handleSubmit = (message: PromptInputMessage) => {
    if (!message.text) {
      return;
    }
    sendMessage({
      text: message.text,
    });
    setInput("");
  };

  // Helper to check if a file has locally saved chat history
  const hasHistory = (filename: string) => {
    if (typeof window === "undefined") return false;
    const history = localStorage.getItem(`chat-history-${filename}`);
    if (!history) return false;
    try {
      const parsed = JSON.parse(history);
      return Array.isArray(parsed) && parsed.length > 0;
    } catch {
      return false;
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {/* Sidebar - list of uploaded files */}
      <aside className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
        {/* Sidebar Header */}
        <div className="p-4 border-b border-slate-800 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold tracking-wider text-slate-400 uppercase flex items-center gap-1.5">
              <Database className="w-4 h-4 text-violet-400" /> Documents DB
            </span>
          </div>
          <Link href="/upload" passHref legacyBehavior>
            <Button className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-medium shadow-md shadow-violet-900/10 flex items-center justify-center gap-2 rounded-lg py-5">
              <Plus className="w-4 h-4" /> Upload PDF
            </Button>
          </Link>
        </div>

        {/* Scrollable File List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 custom-scrollbar">
          <h3 className="px-3 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 mt-1">
            Your Uploaded Files
          </h3>

          {isLoadingFiles ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2 text-slate-500 text-sm">
              <div className="w-6 h-6 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
              Loading database...
            </div>
          ) : files.length === 0 ? (
            <div className="text-center py-10 px-4 text-slate-500">
              <FileText className="w-8 h-8 mx-auto mb-2 text-slate-600" />
              <p className="text-sm">No PDF documents uploaded yet.</p>
              <Link href="/upload" className="text-xs text-violet-400 hover:underline mt-2 inline-block">
                Upload one now
              </Link>
            </div>
          ) : (
            files.map((file) => {
              const active = file === selectedFile;
              const hasSavedChat = hasHistory(file);
              return (
                <button
                  key={file}
                  onClick={() => setSelectedFile(file)}
                  className={`w-full text-left flex items-center justify-between p-3 rounded-lg transition-all border ${
                    active
                      ? "bg-violet-950/40 border-violet-500/50 text-violet-100 shadow-sm"
                      : "bg-transparent border-transparent hover:bg-slate-800/50 text-slate-300 hover:text-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className={`w-4 h-4 shrink-0 ${active ? "text-violet-400" : "text-slate-400"}`} />
                    <span className="text-sm font-medium truncate block pr-2">
                      {file}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {hasSavedChat && (
                      <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    <ChevronRight className={`w-3.5 h-3.5 opacity-50 shrink-0 ${active ? "text-violet-400 opacity-100" : ""}`} />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Chat Panel */}
      <main className="flex-1 flex flex-col h-full bg-slate-950 overflow-hidden relative">
        {selectedFile ? (
          <>
            {/* Active File Chat Header */}
            <header className="h-16 border-b border-slate-900 flex items-center justify-between px-6 bg-slate-950/80 backdrop-blur-md shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-violet-950/50 flex items-center justify-center border border-violet-500/20 text-violet-400 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-100 truncate">
                    {selectedFile}
                  </h2>
                  <span className="text-xs text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Active PDF Context
                  </span>
                </div>
              </div>

              {messages.length > 0 && (
                <Button
                  onClick={handleClearHistory}
                  variant="ghost"
                  className="text-slate-400 hover:text-red-400 hover:bg-slate-900 flex items-center gap-1.5 text-xs rounded-lg"
                  title="Clear conversation history for this document"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear History
                </Button>
              )}
            </header>

            {/* Chat Conversation Thread */}
            <div className="flex-1 overflow-hidden p-6 relative flex flex-col justify-between">
              <Conversation className="h-full">
                <ConversationContent>
                  {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto text-center space-y-4 pt-10">
                      <div className="w-12 h-12 rounded-full bg-violet-950/30 flex items-center justify-center border border-violet-500/10 text-violet-400">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-semibold text-slate-200">
                        Chatting with {selectedFile}
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Start asking questions about the document. The chatbot will retrieve details from the PDF vector store to formulate answers.
                      </p>
                      <div className="flex flex-wrap gap-2 justify-center pt-2">
                        <button
                          onClick={() => setInput("What is this document about?")}
                          className="text-xs bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-full px-3 py-1.5 transition-colors"
                        >
                          Summarize this document
                        </button>
                        <button
                          onClick={() => setInput("What are the key points or highlights?")}
                          className="text-xs bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-full px-3 py-1.5 transition-colors"
                        >
                          What are the key points?
                        </button>
                      </div>
                    </div>
                  ) : (
                    messages.map((message) => (
                      <div key={message.id}>
                        {message.parts.map((part, i) => {
                          switch (part.type) {
                            case "text":
                              return (
                                <Fragment key={`${message.id}-${i}`}>
                                  <Message from={message.role}>
                                    <MessageContent>
                                      <Response>{part.text}</Response>
                                    </MessageContent>
                                  </Message>
                                </Fragment>
                              );
                            default:
                              return null;
                          }
                        })}
                      </div>
                    ))
                  )}
                  {(status === "submitted" || status === "streaming") && <Loader />}
                </ConversationContent>
                <ConversationScrollButton />
              </Conversation>

              {/* Chat Input */}
              <PromptInput onSubmit={handleSubmit} className="mt-4 shrink-0 bg-slate-900/60 border border-slate-800 rounded-xl p-1 backdrop-blur-sm">
                <PromptInputBody>
                  <PromptInputTextarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={`Ask a question about ${selectedFile}...`}
                    className="flex items-center text-slate-100 placeholder-slate-500 bg-transparent"
                  />
                </PromptInputBody>
                <PromptInputSubmit disabled={!input.trim() && !status} status={status} />
              </PromptInput>
            </div>
          </>
        ) : (
          /* Empty Workspace Welcome Screen (e.g. if files are loaded but none is selected) */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-xl mx-auto space-y-6">
            <div className="w-16 h-16 bg-gradient-to-br from-violet-500/20 to-indigo-500/20 rounded-2xl flex items-center justify-center border border-violet-500/20 text-violet-400">
              <Sparkles className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-100">
                Welcome to RAG Chatbot Workspace
              </h1>
              <p className="text-sm text-slate-400 leading-relaxed">
                Select an uploaded PDF from the sidebar to view its conversation history or start a new conversation. If you have not uploaded any documents, click below to get started.
              </p>
            </div>
            <div className="flex gap-3">
              <Link href="/upload" passHref legacyBehavior>
                <Button className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold px-6 py-5 rounded-lg flex items-center gap-2">
                  <Upload className="w-4 h-4" /> Upload your first PDF
                </Button>
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}