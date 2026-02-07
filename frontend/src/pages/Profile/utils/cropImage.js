// Helper to crop an image given source and cropping area pixels
export default function getCroppedImg(imageSrc, pixelCrop, outputType = 'blob') {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = pixelCrop.width;
      canvas.height = pixelCrop.height;
      const ctx = canvas.getContext('2d');

      ctx.drawImage(
        image,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        pixelCrop.width,
        pixelCrop.height
      );

      if (outputType === 'blob') {
        canvas.toBlob((blob) => {
          if (!blob) return reject(new Error('Canvas is empty'));
          resolve(blob);
        }, 'image/jpeg', 0.9);
      } else {
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      }
    };
    image.onerror = (e) => reject(e);
    image.src = imageSrc;
  });
}
