import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft, Calendar, User, ArrowRight } from 'lucide-react';

const extractCoverImage = (content: string): string | null => {
  if (!content) return null;
  const match = content.match(/!\[.*?\]\(((?:https?:\/\/|\/api\/)[^\s\)]+)\)/);
  return match ? match[1] : null;
};

const resolveBlogCoverUrl = (post: { slug?: string; content?: string }): string | null => {
  const raw = extractCoverImage(post?.content || '');
  if (raw && !raw.includes('pollinations.ai')) {
    return raw;
  }
  if (post?.slug) {
    return `/api/blog/public/cover/${encodeURIComponent(post.slug)}`;
  }
  return raw;
};

export default function BlogPost({ slug }: { slug: string }) {
  const [post, setPost] = useState<any>(null);
  const [relatedPosts, setRelatedPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const res = await fetch(`/api/blog/public/${slug}`);
        if (res.ok) {
          const data = await res.json() as { post: any, relatedPosts: any[] };
          setPost(data.post);
          setRelatedPosts(data.relatedPosts || []);
        } else {
          setPost(null);
          setRelatedPosts([]);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchPost();
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-4 animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-16 bg-gray-200 rounded w-3/4"></div>
          <div className="h-64 bg-gray-200 rounded w-full mt-8"></div>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-gray-50 pt-32 pb-12 px-4 text-center">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Artikel Tidak Ditemukan</h2>
        <button onClick={() => window.history.back()} className="text-blue-600 font-bold hover:underline">Kembali ke Blog</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pt-24 pb-12 px-4 sm:px-6 lg:px-8">
      <article className="max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        <button onClick={() => window.history.back()} className="inline-flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-blue-600 transition-colors mb-8">
          <ArrowLeft size={16} /> Kembali
        </button>
        
        <header className="mb-10">
          <h1 className="text-4xl md:text-5xl font-black text-gray-900 leading-tight mb-6">
            {post.title}
          </h1>
          <div className="flex items-center gap-6 border-y border-gray-100 py-4">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
              <Calendar size={16} className="text-gray-400" />
              {new Date(post.published_at || post.uploaded_at).toLocaleDateString('id-ID', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </div>
            <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
              <User size={16} className="text-gray-400" />
              Admin
            </div>
          </div>
        </header>

        {/* Cover Thumbnail Artikel */}
        {(() => {
          const coverImg = resolveBlogCoverUrl(post);
          if (coverImg && !imgFailed) {
            return (
              <div className="w-full aspect-[16/9] sm:h-80 md:h-96 rounded-2xl overflow-hidden mb-10 shadow-sm border border-gray-200 bg-[#FAF6EE] relative group">
                <img 
                  src={coverImg} 
                  alt={post.title} 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={() => setImgFailed(true)}
                />
              </div>
            );
          }
          return (
            <div className="w-full h-48 sm:h-64 rounded-2xl bg-[#FAF6EE] border border-gray-200 flex items-center justify-center mb-10 overflow-hidden relative">
              <div className="absolute -right-12 -top-12 w-52 h-52 rounded-full bg-blue-600/10 pointer-events-none" />
              <div className="absolute -left-10 -bottom-10 w-40 h-40 rounded-2xl rotate-12 bg-[#E87A64]/15 pointer-events-none" />
              <div className="relative z-10 flex flex-col items-center justify-center text-slate-900">
                <div className="w-14 h-14 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-3 shadow-sm">
                  <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <span className="font-bold text-xl md:text-2xl text-center px-6 leading-snug line-clamp-3">
                  {post.title}
                </span>
              </div>
            </div>
          );
        })()}

        <div className="prose prose-lg max-w-none prose-headings:font-bold prose-a:text-blue-600 prose-img:rounded-2xl prose-img:shadow-sm">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {(post?.content || '')
              .replace(/^\s*#\s+[^\n]*\n?/, '')
              .replace(/!\[.*?\]\((?:https?:\/\/|\/api\/)[^\s\)]+\)\n?/, (match: string, offset: number) => {
                return offset < 80 ? '' : match;
              })}
          </ReactMarkdown>
        </div>

        {relatedPosts.length > 0 && (
          <div className="mt-16 pt-10 border-t border-gray-100">
            <h3 className="text-2xl font-bold text-gray-800 mb-6">Artikel Terkait</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {relatedPosts.map((rp) => (
                <a 
                  href={`/blog/${rp.slug}`} 
                  key={rp.id}
                  className="group block bg-gray-50/50 p-5 rounded-3xl hover:bg-blue-50 transition-colors border border-gray-100 hover:border-blue-200"
                >
                  <h4 className="font-bold text-gray-800 group-hover:text-blue-600 transition-colors mb-3 line-clamp-2 text-sm leading-relaxed">
                    {rp.title}
                  </h4>
                  <div className="flex items-center gap-2 text-xs font-bold text-gray-400">
                    <Calendar size={12} />
                    {new Date(rp.published_at || rp.uploaded_at).toLocaleDateString('id-ID', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
        
      </article>
    </div>
  );
}
