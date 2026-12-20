import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { useExplorerStore } from '../../store/explorerStore';
import { api, ApiClientError } from '../../services/api';
import { MarkdownText } from '../common/MarkdownText';

const DEFAULT_SUGGESTED_QUESTIONS = [
  'Explain the main architecture.',
  'What are the main entry points?',
  'Which files have the most dependents?',
];

export const AiAssistantPanel: React.FC = () => {
  const {
    analysisId,
    selectedNodeId,
    graph,
    summary,
    chatMessages,
    aiLoading,
    aiError,
    addChatMessage,
    clearChat,
    setAiLoading,
    setAiError,
    selectNode,
    setRightPanelTab,
  } = useExplorerStore();

  const suggestedQuestions =
    summary?.suggestedQuestions && summary.suggestedQuestions.length > 0
      ? summary.suggestedQuestions
      : DEFAULT_SUGGESTED_QUESTIONS;

  const [input, setInput] = useState('');
  const [lastQuestion, setLastQuestion] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastMsgRef = useRef<HTMLDivElement | null>(null);

  const selectedNode = graph?.nodes.find((n) => n.id === selectedNodeId);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const lastMsg = chatMessages[chatMessages.length - 1];
    if (lastMsg?.role === 'assistant' && !aiLoading && lastMsgRef.current) {
      // Smoothly bring the start of the new AI answer into view
      lastMsgRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [chatMessages, aiLoading]);

  async function sendQuestion(questionText: string) {
    const q = questionText.trim();
    if (!q || !analysisId || aiLoading) return;

    setLastQuestion(q);
    setAiError(null);
    addChatMessage({
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
    });
    setInput('');
    setAiLoading(true);

    try {
      const history = chatMessages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await api.askQuestion(analysisId, {
        question: q,
        selectedNodeId: selectedNodeId || undefined,
        conversationHistory: history,
      });

      addChatMessage({
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        references: res.references,
        evidenceInsufficient: res.evidenceInsufficient,
      });
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'CodeVerse AI could not complete the request.';
      setAiError(msg);
    } finally {
      setAiLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden h-full">
      <div className="px-gutter-lg py-gutter-md border-b border-outline flex items-center justify-between shrink-0">
        <div>
          <h2 className="font-headline text-title-md text-on-surface">CodeVerse AI</h2>
          <p className="font-body text-body-sm text-on-surface-secondary">
            {selectedNode
              ? `Context: ${selectedNode.label}`
              : 'Grounded in static AST & source'}
          </p>
        </div>
        {chatMessages.length > 0 && (
          <button
            type="button"
            onClick={clearChat}
            className="font-mono text-mono-xs text-on-surface-secondary hover:text-on-surface cursor-pointer"
          >
            Clear chat
          </button>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md">
        {chatMessages.length === 0 && (
          <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
            <span className="font-mono text-mono-xs text-on-surface-secondary uppercase tracking-wider">
              Suggested Questions
            </span>
            {suggestedQuestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendQuestion(q)}
                className="text-left px-gutter-md py-gutter-sm rounded bg-surface border border-outline hover:border-secondary font-body text-body-sm text-on-surface-secondary hover:text-on-surface cursor-pointer transition-colors"
              >
                {q}
              </button>
            ))}
            {selectedNode && (
              <button
                type="button"
                onClick={() => void sendQuestion(`Explain ${selectedNode.path} and what depends on it.`)}
                className="text-left px-gutter-md py-gutter-sm rounded bg-surface border border-outline hover:border-primary font-body text-body-sm text-secondary hover:text-on-surface cursor-pointer transition-colors"
              >
                Explain {selectedNode.label}
              </button>
            )}
          </div>
        )}

        {chatMessages.map((msg, idx) =>
          msg.role === 'user' ? (
            <div
              key={msg.id}
              className="self-end max-w-[88%] rounded-lg bg-primary-container border border-primary/40 px-gutter-md py-gutter-sm"
            >
              <p className="font-body text-body-sm text-on-primary-container">{msg.content}</p>
            </div>
          ) : (
            <div
              key={msg.id}
              ref={idx === chatMessages.length - 1 ? lastMsgRef : undefined}
              className="self-start max-w-[95%] rounded-lg bg-surface-container border border-outline p-gutter-md flex flex-col gap-gutter-sm"
            >
              <MarkdownText
                text={msg.content}
                className="font-body text-body-sm text-on-surface-secondary text-pretty leading-relaxed"
              />
              {msg.references && msg.references.length > 0 && (
                <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs">
                  {msg.references.map((ref) => (
                    <button
                      key={ref.nodeId}
                      type="button"
                      onClick={() => {
                        selectNode(ref.nodeId, true);
                        setRightPanelTab('inspector');
                      }}
                      title={ref.path}
                      className="px-gutter-sm py-0.5 rounded bg-surface-secondary border border-outline hover:border-secondary font-mono text-mono-xs text-secondary cursor-pointer"
                    >
                      {ref.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        )}

        {aiLoading && (
          <div className="self-start w-full rounded-xl bg-surface-container border border-primary/35 p-gutter-md flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="relative w-6 h-6 shrink-0" aria-hidden="true">
                <span className="absolute inset-0 rounded-full border-2 border-primary/25 border-t-secondary animate-spin" />
                <span className="absolute inset-1.5 rounded-full bg-primary/40 animate-pulse" />
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-mono-xs text-secondary">
                  CodeVerse AI is thinking...
                </span>
                <span className="font-body text-[11px] text-muted-text">
                  Analyzing AST graph &amp; source context
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="h-2.5 w-11/12 rounded bg-surface-container-high animate-pulse" />
              <div className="h-2.5 w-4/5 rounded bg-surface-container-high animate-pulse" />
              <div className="h-2.5 w-2/3 rounded bg-surface-container-high animate-pulse" />
            </div>
          </div>
        )}

        {aiError && (
          <div className="rounded-lg bg-error-container/70 border border-error/50 p-gutter-md flex flex-col gap-gutter-sm">
            <p className="font-body text-body-sm text-on-error-container">{aiError}</p>
            {lastQuestion && (
              <button
                type="button"
                onClick={() => void sendQuestion(lastQuestion)}
                className="inline-flex items-center gap-1 self-start px-gutter-sm py-1 rounded bg-surface-secondary border border-outline text-on-surface font-label text-label-sm cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}
      </div>

      <form
        onSubmit={handleFormSubmit}
        className="p-gutter-md border-t border-outline bg-surface-secondary flex items-center gap-gutter-sm shrink-0"
      >
        <label htmlFor="ai-input" className="sr-only">
          Ask CodeVerse AI
        </label>
        <input
          id="ai-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about files, routes, or architecture..."
          className="flex-1 rounded bg-surface border border-outline px-gutter-md py-gutter-sm font-body text-body-sm text-on-surface placeholder:text-on-surface-secondary focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={aiLoading || !input.trim()}
          aria-label="Send message"
          className="w-9 h-9 rounded bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary-hover flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
};
