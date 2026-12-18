'use client';

/**
 * Signature-pad hook for the POS page.
 *
 * Extracted verbatim from page.tsx (signature-capture section) so the page
 * component stays a thin orchestrator. Owns the modal open-flag, the canvas
 * ref, the persisted signature value, and the draw/save/clear handlers.
 */
import { useCallback, useRef, useState } from 'react';
import { canvasToDataUrl, clearCanvas } from '../../../../src/lib/pos-utils';

export function usePosSignaturePad(shopId: string) {
  const [showSignature, setShowSignature] = useState(false);
  const signatureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [signatureData, setSignatureData] = useState<string | null>(null);

  const startSignatureDrawing = useCallback(() => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    let drawing = false;
    let last = { x: 0, y: 0 };
    const getPos = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (canvas.width / rect.width),
        y: (e.clientY - rect.top) * (canvas.height / rect.height),
      };
    };
    const down = (e: PointerEvent) => {
      drawing = true;
      last = getPos(e);
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drawing) return;
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last = p;
    };
    const up = (e: PointerEvent) => {
      drawing = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {}
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointerleave', up);
    // Cleanup stored on canvas dataset
    (canvas as any).__cleanup = () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointerleave', up);
    };
  }, []);

  const saveSignature = () => {
    if (!signatureCanvasRef.current) return;
    const data = canvasToDataUrl(signatureCanvasRef.current);
    setSignatureData(data);
    setShowSignature(false);
    try {
      localStorage.setItem(`pos_signature_${shopId}`, data);
    } catch {}
  };

  const clearSignature = () => {
    if (signatureCanvasRef.current) {
      clearCanvas(signatureCanvasRef.current);
      startSignatureDrawing();
    }
    setSignatureData(null);
    try {
      localStorage.removeItem(`pos_signature_${shopId}`);
    } catch {}
  };

  return {
    showSignature,
    setShowSignature,
    signatureCanvasRef,
    signatureData,
    setSignatureData,
    startSignatureDrawing,
    saveSignature,
    clearSignature,
  };
}
