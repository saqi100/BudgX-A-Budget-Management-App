const SIZE = 192;

/** Where to cut the middle square out of a picture. */
export function centerSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

/**
 * Shrinks a photo to a small square, a few kilobytes as text. Drawing it
 * again also leaves out what the camera noted in the file, such as the place.
 */
export async function makeProfilePicture(file: Blob): Promise<string> {
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Could not draw the picture');
  }
  // JPEG has no transparency; without this, clear parts turn black.
  context.fillStyle = 'white';
  context.fillRect(0, 0, SIZE, SIZE);
  const { x, y, side } = centerSquare(image.width, image.height);
  context.drawImage(image, x, y, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.8);
}
