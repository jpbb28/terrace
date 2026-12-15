import type { Metadata } from "next";
import SiteNav from "@/components/SiteNav";
import BlogIndexContent from "./BlogIndexContent";
import { posts } from "@/data/posts";
import { buildBlogIndexMetadata, buildBlogIndexJsonLd } from "@/lib/blogSeo";

export const metadata: Metadata = buildBlogIndexMetadata("en");

const jsonLd = buildBlogIndexJsonLd(posts, "en");

export default function BlogIndex() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="min-h-screen bg-background">
        <SiteNav pageLang="en" altHref="/fr/blog" />
        <main>
          <BlogIndexContent />
        </main>
      </div>
    </>
  );
}
