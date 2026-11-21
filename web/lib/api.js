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