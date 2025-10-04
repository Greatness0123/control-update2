import React, { useState, useRef, useEffect, useCallback, ReactNode } from 'react';
import { X } from 'lucide-react';

interface DraggableModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  className?: string;
  initialPosition?: { x: number; y: number };
}

/**
 * DraggableModal Component
 * A glassmorphic modal that can be dragged around the screen
 * Features:
 * - Draggable by header
 * - Close button with trash icon
 * - Glassmorphism styling
 * - Position reset on close
 */
const DraggableModal: React.FC<DraggableModalProps> = ({
  isOpen,
  onClose,
  children,
  title = "Modal",
  className = "",
  initialPosition = { x: 0, y: 0 }
}) => {
  // State to determine if the modal is being dragged
  const [isDragging, setIsDragging] = useState(false);

  // State to keep track of the modal's position
  const [position, setPosition] = useState<{ x: number; y: number }>(initialPosition);

  // Ref to store the initial mouse position when dragging starts
  const startPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Ref to store the modal element
  const modalRef = useRef<HTMLDivElement | null>(null);

  // Function to handle mouse movement while dragging
  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;
      setPosition({
        x: e.clientX - startPos.current.x,
        y: e.clientY - startPos.current.y,
      });
    },
    [isDragging]
  );

  // Function to handle the end of a drag event
  const onMouseUp = () => {
    setIsDragging(false);
  };

  // Function to handle the start of a drag event
  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setIsDragging(true);
    startPos.current = { x: e.clientX - position.x, y: e.clientY - position.y };
  };

  // Effect to add and clean up event listeners for dragging
  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDragging, onMouseMove]);

  // Reset position when the modal is closed
  useEffect(() => {
    if (!isOpen) {
      setPosition(initialPosition);
    }
  }, [isOpen, initialPosition]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-60 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        className={`glass-modal ${className}`}
        onClick={(e) => e.stopPropagation()}
        style={{ 
          transform: `translate(${position.x}px, ${position.y}px)`,
          minWidth: '300px',
          maxWidth: '90vw',
          maxHeight: '90vh',
          overflow: 'auto'
        }}
      >
        {/* Draggable Header */}
        <div 
          className="modal-drag-handle flex items-center justify-between"
          onMouseDown={onMouseDown}
        >
          <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
          <button
            onClick={onClose}
            className="modal-close-btn"
            aria-label="Close modal"
          >
            <X size={16} className="text-white" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 glass-content">
          {children}
        </div>
      </div>
    </div>
  );
};

export default DraggableModal;