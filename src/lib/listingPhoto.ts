export const maxPhotoSize = 5 * 1024 * 1024;

export function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result).split(',', 2)[1];
      if (data) resolve(data);
      else reject(new Error('Unreadable photo'));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
