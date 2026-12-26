import type {ServerResponse} from 'node:http'

export async function getPublic<T>(path: string, res: ServerResponse, timeout=5500): Promise<T | null> {
  res.setHeader('Cache-Control','private, no-store')
  const response = await fetch(process.env.CAPY_API + '/api/public/' + path,
    {cache:'no-store',signal:AbortSignal.timeout(timeout)})
  if (response.status===404) return null
  if (!response.ok) throw new Error('文章服务暂时不可用')
  return response.json()
}
