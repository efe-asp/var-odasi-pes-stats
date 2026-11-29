import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, X, ZoomIn, ZoomOut } from 'lucide-react'

interface Props {
  src: string
  onConfirm: (croppedDataUrl: string) => void
  onClose: () => void
}

export default function PhotoCropModal({ src, onConfirm, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Image transform state (we move the image under a fixed circular crop)
  const [imgX, setImgX] = useState(0)
  const [imgY, setImgY] = useState(0)
  const [scale, setScale] = useState(1)
  const [loaded, setLoaded] = useState(false)

  // Drag state
  const drag = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null)

  const CROP_SIZE = 240 // circle diameter in px

  // Load image and center it
  useEffect(() => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      imgRef.current = img
      setLoaded(true)
      // Auto-fit: scale so the smaller dimension fills the crop circle
      const fit = Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight)
      setScale(fit)
      setImgX(0)
      setImgY(0)
    }
    img.onerror = () => {
      // Try without crossOrigin (same-origin images)
      const img2 = new Image()
      img2.onload = () => {
        imgRef.current = img2
        setLoaded(true)
        const fit = Math.max(CROP_SIZE / img2.naturalWidth, CROP_SIZE / img2.naturalHeight)
        setScale(fit)
        setImgX(0)
        setImgY(0)
      }
      img2.src = src
    }
    img.src = src
  }, [src])

  // Draw preview on canvas whenever transform changes
  useEffect(() => {
    if (!loaded || !imgRef.current || !canvasRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')!
    const img = imgRef.current
    const half = CROP_SIZE / 2

    canvas.width = CROP_SIZE
    canvas.height = CROP_SIZE

    ctx.clearRect(0, 0, CROP_SIZE, CROP_SIZE)

    // Clip to circle
    ctx.save()
    ctx.beginPath()
    ctx.arc(half, half, half, 0, Math.PI * 2)
    ctx.clip()

    // Draw image centered: imgX/imgY are offsets from center in display px,
    // we map them to canvas coords via scale
    const displayW = img.naturalWidth * scale
    const displayH = img.naturalHeight * scale
    const drawX = half - displayW / 2 + imgX
    const drawY = half - displayH / 2 + imgY

    ctx.drawImage(img, drawX, drawY, displayW, displayH)
    ctx.restore()
  }, [loaded, imgX, imgY, scale])

  // Mouse drag on the preview area
  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    drag.current = { startX: e.clientX, startY: e.clientY, ox: imgX, oy: imgY }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!drag.current) return
    const dx = e.clientX - drag.current.startX
    const dy = e.clientY - drag.current.startY
    setImgX(drag.current.ox + dx)
    setImgY(drag.current.oy + dy)
  }, [])

  const onMouseUp = useCallback(() => {
    drag.current = null
    window.removeEventListener('mousemove', onMouseMove)
    window.removeEventListener('mouseup', onMouseUp)
  }, [onMouseMove])

  // Touch drag
  const touchRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    touchRef.current = { x: t.clientX, y: t.clientY, ox: imgX, oy: imgY }
  }
  const onTouchMove = (e: React.TouchEvent) => {
    if (!touchRef.current) return
    const t = e.touches[0]
    setImgX(touchRef.current.ox + t.clientX - touchRef.current.x)
    setImgY(touchRef.current.oy + t.clientY - touchRef.current.y)
  }

  const zoom = (delta: number) => {
    setScale((s) => Math.min(5, Math.max(0.1, s + delta)))
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    zoom(-e.deltaY * 0.001)
  }

  const handleConfirm = () => {
    if (!canvasRef.current) return
    const dataUrl = canvasRef.current.toDataURL('image/webp', 0.88)
    onConfirm(dataUrl)
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="relative w-full max-w-sm rounded-3xl shadow-2xl" style={{ background: 'var(--card-solid)' }}>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-lg font-bold text-white">Fotoğrafı Ayarla</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {/* Crop area */}
        <div className="flex flex-col items-center gap-4 px-5 py-6">
          <p className="text-sm text-white/60">Resmi sürükle ve yakınlaştır • Daire içindeki kısım kaydedilir</p>

          {/* Canvas preview with circular overlay */}
          <div
            ref={containerRef}
            className="relative select-none overflow-hidden rounded-full border-4 border-cyan/60 shadow-lg"
            style={{ width: CROP_SIZE, height: CROP_SIZE, cursor: 'move' }}
            onMouseDown={onMouseDown}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onWheel={handleWheel}
          >
            {!loaded && (
              <div className="flex h-full w-full items-center justify-center bg-slate-800 text-white/40 text-sm">
                Yükleniyor...
              </div>
            )}
            <canvas
              ref={canvasRef}
              width={CROP_SIZE}
              height={CROP_SIZE}
              className="block"
              style={{ display: loaded ? 'block' : 'none' }}
            />
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => zoom(-0.1)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <ZoomOut size={16} />
            </button>
            <input
              type="range"
              min={0.1}
              max={5}
              step={0.05}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="w-36 accent-cyan"
            />
            <button
              onClick={() => zoom(0.1)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <ZoomIn size={16} />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 border-t border-white/10 px-5 py-4">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/20 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
          >
            Vazgeç
          </button>
          <button
            onClick={handleConfirm}
            disabled={!loaded}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan py-2.5 text-sm font-bold text-black hover:opacity-90 disabled:opacity-40"
          >
            <Check size={16} /> Kaydet
          </button>
        </div>
      </div>
    </div>
  )
}
