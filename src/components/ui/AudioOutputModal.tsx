import React from 'react';
import DraggableModal from './DraggableModal';
import MarkdownRenderer from './MarkdownRenderer';
import { Volume2 } from 'lucide-react';

interface AudioOutputModalProps {
  isOpen: boolean;
  onClose: () => void;
  content: string;
  timestamp?: number;
}

/**
 * AudioOutputModal Component
 * Displays audio transcription/analysis results in a draggable modal
 * Features:
 * - Draggable modal
 * - Markdown rendering for formatted content
 * - Timestamp display
 * - Delete button
 */
const AudioOutputModal: React.FC<AudioOutputModalProps> = ({
  isOpen,
  onClose,
  content,
  timestamp
}) => {
  const formatTimestamp = (ts?: number) => {
    if (!ts) return '';
    const date = new Date(ts);
    return date.toLocaleTimeString();
  };

  return (
    <DraggableModal
      isOpen={isOpen}
      onClose={onClose}
      title="Audio Output"
      className="w-[500px]"
    >
      <div className="space-y-3">
        {/* Header with icon and timestamp */}
        <div className="flex items-center justify-between pb-2 border-b border-white/20">
          <div className="flex items-center gap-2">
            <Volume2 size={18} className="text-blue-600" />
            <span className="text-xs font-medium text-gray-700">Audio Analysis</span>
          </div>
          {timestamp && (
            <span className="text-xs text-gray-500">{formatTimestamp(timestamp)}</span>
          )}
        </div>

        {/* Content with markdown support */}
        <div className="text-sm text-gray-800">
          <MarkdownRenderer content={content} />
        </div>
      </div>
    </DraggableModal>
  );
};

export default AudioOutputModal;