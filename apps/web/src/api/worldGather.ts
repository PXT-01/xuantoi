import { apiClient } from './client';

export async function gatheredNodes(): Promise<string[]> {
  const { data } = await apiClient.get<{ data: { collected: string[] } }>('/world/gather');
  return data.data.collected;
}

export async function gatherNode(node: string): Promise<{ itemKey: string; qty: number }> {
  const { data } = await apiClient.post<{ data: { itemKey: string; qty: number } }>('/world/gather/' + encodeURIComponent(node));
  return data.data;
}
