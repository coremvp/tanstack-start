'use client';

import { useState } from 'react';
import { ThumbsUpIcon, ThumbsDownIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Feedback {
  opinion: 'good' | 'bad';
  message: string;
  url: string;
}

export interface ActionResponse {
  githubUrl?: string;
}

export interface FeedbackProps {
  onRateAction?: (url: string, feedback: Feedback) => Promise<ActionResponse | void>;
}

export function Feedback({ onRateAction }: FeedbackProps) {
  const [opinion, setOpinion] = useState<'good' | 'bad' | null>(null);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [githubUrl, setGithubUrl] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!opinion || !onRateAction) return;

    setLoading(true);
    try {
      const feedback: Feedback = {
        opinion,
        message,
        url: window.location.href,
      };

      const result = await onRateAction(window.location.href, feedback);
      
      if (result && 'githubUrl' in result && result.githubUrl) {
        setGithubUrl(result.githubUrl);
      }
      
      setSubmitted(true);
    } catch (error) {
      console.error('feedback submission failed:', error);
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="border-t border-fd-border pt-6 mt-8">
        <div className="flex flex-col items-center gap-2 p-4 rounded-lg bg-fd-accent/50">
          <p className="text-sm font-medium text-fd-foreground">feedback received</p>
          <p className="text-xs text-fd-muted-foreground">thank you for helping us improve</p>
          {githubUrl && (
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-fd-primary hover:underline"
            >
              view on github
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-fd-border pt-6 mt-8">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <p className="text-sm font-medium text-fd-foreground">Was this page helpful?</p>
          <div className="flex gap-2">
            <button
              onClick={() => setOpinion('good')}
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1.5 text-sm border border-fd-border rounded-full transition-colors',
                opinion === 'good'
                  ? 'bg-fd-primary text-secondary'
                  : 'hover:bg-fd-accent hover:text-fd-accent-foreground'
              )}
            >
              <ThumbsUpIcon className="w-4 h-4" />
              Good
            </button>
            <button
              onClick={() => setOpinion('bad')}
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1.5 text-sm border border-fd-border rounded-full transition-colors',
                opinion === 'bad'
                  ? 'bg-fd-primary text-secondary'
                  : 'hover:bg-fd-accent hover:text-fd-accent-foreground'
              )}
            >
              <ThumbsDownIcon className="w-4 h-4" />
              Bad
            </button>
          </div>
        </div>

        {opinion && (
          <div className="flex flex-col gap-3">
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                opinion === 'good'
                  ? 'What did you like? (optional)'
                  : 'What can we improve?'
              }
              className="w-full px-3 py-2 text-sm border border-fd-border rounded-md bg-fd-background text-fd-foreground placeholder:text-fd-muted-foreground focus:outline-none focus:ring-2 focus:ring-fd-ring"
              rows={3}
            />
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="self-start px-4 py-2 text-sm font-medium rounded-full bg-fd-primary text-secondary hover:bg-fd-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Submitting...' : 'Submit feedback'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
