import fs from 'fs/promises';
import path from 'path';

export async function deleteLocalUpload(publicPath) {
  if (!publicPath || typeof publicPath !== 'string') return;
  if (!publicPath.startsWith('/uploads/')) return;

  const relativePath = publicPath.replace(/^\/+/, '');
  const fullPath = path.resolve(relativePath);
  const uploadsRoot = path.resolve('uploads');

  // Guard against path traversal
  if (
    fullPath !== uploadsRoot &&
    !fullPath.startsWith(`${uploadsRoot}${path.sep}`)
  ) {
    return;
  }

  try {
    await fs.unlink(fullPath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`Failed to delete local upload ${fullPath}:`, err.message);
    }
  }
}