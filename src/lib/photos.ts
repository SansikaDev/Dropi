import imageCompression from 'browser-image-compression'

const OPTIONS = {
  maxSizeMB: 0.25,
  maxWidthOrHeight: 1280,
  useWebWorker: true,
  fileType: 'image/jpeg' as const,
}

export async function compressPhoto(file: File): Promise<string> {
  const compressed = await imageCompression(file, OPTIONS)
  return fileToDataUrl(compressed)
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read photo'))
    reader.readAsDataURL(file)
  })
}
