import { notFound } from "next/navigation";
import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import { posts, getPost } from "@/data/posts";
import { buildBlogPostMetadata, buildBlogPostJsonLd } from "@/lib/blogSeo";
import BlogPostContent from "./BlogPostContent";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  return buildBlogPostMetadata(post, "en");
}

export default async function BlogPost({ params }: Props) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const jsonLd = buildBlogPostJsonLd(post, "en");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="min-h-screen bg-background">
        <SiteNav
          back="/blog"
          backLabel="Notes"
          backLabelFr="Notes"
          pageLang="en"
          altHref={`/fr/blog/${slug}`}
        />
        <main>
          <BlogPostContent post={post} />
        </main>
      </div>
    </>
  );
}
