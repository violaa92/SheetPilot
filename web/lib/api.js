// API se baat karne ka ek hi tareeqa. Cookie hamesha saath jati hai (credentials: 'include').
const BASE = process.env.NEXT_PUBLIC_API_URL;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the API running?', 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // jawab JSON nahi tha
  }

  if (!res.ok) {
    throw new ApiError(data?.error || 'Something went wrong', res.status);
  }
  return data;
}

// Progress bar ke saath file upload (fetch progress nahi dikha sakta, isliye XMLHttpRequest)
export function uploadFile(path, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE}${path}`);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // jawab JSON nahi tha
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(data?.error || 'Upload failed', xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('Cannot reach the server. Is the API running?', 0));
    xhr.send(formData);
  });
}