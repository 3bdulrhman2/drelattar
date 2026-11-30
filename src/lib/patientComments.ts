import { supabase } from './supabase';

export interface PatientComment { id: string; author_name: string; comment: string; rating: number | null; status: 'pending' | 'approved' | 'rejected'; created_at: string }

export async function fetchApprovedComments(): Promise<PatientComment[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('patient_comments')
    .select('id,author_name,comment,rating,status,created_at').eq('status', 'approved')
    .order('created_at', { ascending: false }).limit(100);
  return error || !data ? [] : (data as PatientComment[]);
}

export async function submitComment(name: string, comment: string, requestId: string, rating: number): Promise<{ ok: boolean; message?: string }> {
  if (!supabase) return { ok: false, message: 'الخدمة غير متصلة حالياً. حاول لاحقاً.' };
  const { error } = await supabase.rpc('submit_patient_comment', { p_request_id: requestId, p_name: name.trim(), p_comment: comment.trim(), p_rating: rating });
  if (!error) return { ok: true };
  if (error.code === '23505') return { ok: true }; // same request already saved
  if (error.code === '22023') return { ok: false, message: 'راجع الاسم والتعليق (الاسم من حرفين، والتعليق من 5 أحرف إلى 600 حرف، والتقييم من 1 إلى 5).' };
  if (error.code === '53400') return { ok: false, message: 'وصلتنا تعليقات كتير في وقت قصير. حاول بعد شوية.' };
  return { ok: false, message: 'تعذر إرسال التعليق. حاول مرة تانية.' };
}

export async function fetchAllComments(): Promise<PatientComment[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('patient_comments')
    .select('id,author_name,comment,rating,status,created_at').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  return (data || []) as PatientComment[];
}

export async function setCommentStatus(id: string, status: 'approved' | 'rejected' | 'pending'): Promise<void> {
  if (!supabase) throw new Error('offline');
  const { error } = await supabase.from('patient_comments')
    .update({ status, approved_at: status === 'approved' ? new Date().toISOString() : null }).eq('id', id);
  if (error) throw error;
}

export async function deleteComment(id: string): Promise<void> {
  if (!supabase) throw new Error('offline');
  const { error } = await supabase.from('patient_comments').delete().eq('id', id);
  if (error) throw error;
}
