import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { format } from "date-fns";
import { ArrowLeft, ArrowRight, BookOpen, Search } from "lucide-react";
import { PageHero } from "@/components/marketing/page-hero";
import { Reveal } from "@/components/marketing/reveal";
import { Button } from "@/components/ui/button";
import { optimizedImageProps } from "@/config/images";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Blog: guides to renting as a student",
  description: "Practical guides on finding a home, budgeting, leases and student life, from the Lodger team.",
  alternates: { canonical: "/blog" },
};

type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt?: string;
  coverImage?: string;
  category?: string;
  publishedAt: string;
  author: { name: string; image?: string };
};

type PostsResponse = { posts: BlogPost[]; pagination?: { totalPages: number } };

const BLOG_API_URL = process.env.NEXT_PUBLIC_BLOG_API_URL || "https://lodger-blog.vercel.app/api/v1/posts";
const PUBLIC_BLOG_URL = process.env.NEXT_PUBLIC_BLOG_URL || "https://lodger-blog.vercel.app/post";

async function getPosts(page: number, search: string): Promise<PostsResponse | null> {
  try {
    const res = await fetch(`${BLOG_API_URL}?page=${page}&limit=9&search=${encodeURIComponent(search)}`, { next: { revalidate: 600 } });
    if (!res.ok) throw new Error(`Blog API responded ${res.status}`);
    return (await res.json()) as PostsResponse;
  } catch (error) {
    console.error("Could not load blog posts:", error);
    return null;
  }
}

const pageHref = (page: number, search: string) => {
  const params = new URLSearchParams();
  if (page > 1) params.set("page", String(page));
  if (search) params.set("query", search);
  const qs = params.toString();
  return qs ? `/blog?${qs}` : "/blog";
};

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ page?: string; query?: string }> }) {
  const params = await searchParams;
  const page = Math.max(1, Number(params?.page) || 1);
  const search = params?.query?.trim() || "";
  const data = await getPosts(page, search);
  const posts = data?.posts ?? [];
  const totalPages = data?.pagination?.totalPages ?? 1;

  return (
    <>
      <PageHero
        eyebrow="The Lodger blog"
        image="/images/marketing/writing-notes.webp"
        title="Guides for renting as a student"
        description="Practical advice on finding a place, reading a lease, budgeting for rent and settling in."
      >
        <form action="/blog" role="search" className="relative w-full max-w-md">
          <label htmlFor="blog-search" className="sr-only">
            Search articles
          </label>
          <Search aria-hidden className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="blog-search"
            name="query"
            type="search"
            defaultValue={search}
            placeholder="Search articles"
            className="h-12 w-full rounded-xl bg-white pl-11 pr-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary-light"
          />
        </form>
      </PageHero>

      <section className="bg-background py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {search && data && (
            <p className="mb-8 text-sm text-muted-foreground">
              {posts.length ? `Results for “${search}”` : `No articles match “${search}”.`}{" "}
              <Link href="/blog" className="font-medium text-primary hover:underline">
                Clear search
              </Link>
            </p>
          )}

          {!data ? (
            <div className="mx-auto max-w-md rounded-2xl border bg-card p-10 text-center">
              <BookOpen aria-hidden className="mx-auto h-8 w-8 text-muted-foreground" />
              <h2 className="mt-4 font-semibold">The blog is taking a break</h2>
              <p className="mt-1 text-sm text-muted-foreground">We couldn&apos;t load articles just now. Please try again shortly.</p>
              <Button asChild variant="outline" className="mt-6 rounded-xl">
                <a href={siteConfig.blogUrl} target="_blank" rel="noopener noreferrer">
                  Open the blog directly
                </a>
              </Button>
            </div>
          ) : posts.length ? (
            <Reveal stagger={0.06} className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => (
                <a key={post.id} href={`${PUBLIC_BLOG_URL}/${post.slug}`} target="_blank" rel="noopener" className="group flex flex-col">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-muted">
                    {post.coverImage ? (
                      <Image
                        {...optimizedImageProps(post.coverImage)}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground/40">
                        <BookOpen aria-hidden className="h-10 w-10" />
                      </div>
                    )}
                  </div>
                  <p className="mt-4 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    {post.category && <span className="font-medium text-primary">{post.category}</span>}
                    {post.category && <span aria-hidden>·</span>}
                    <time dateTime={post.publishedAt}>{format(new Date(post.publishedAt), "d MMMM yyyy")}</time>
                    <span aria-hidden>·</span>
                    <span>{post.author?.name}</span>
                  </p>
                  <h2 className="mt-2 font-headline text-xl font-bold leading-snug tracking-tight group-hover:underline group-hover:underline-offset-4">
                    {post.title}
                  </h2>
                  {post.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>}
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                    Read article <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </a>
              ))}
            </Reveal>
          ) : (
            !search && <p className="text-center text-muted-foreground">New articles are on their way.</p>
          )}

          {data && totalPages > 1 && (
            <nav aria-label="Blog pages" className="mt-16 flex items-center justify-center gap-3">
              {page > 1 ? (
                <Button asChild variant="outline" className="rounded-xl">
                  <Link href={pageHref(page - 1, search)}>
                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Newer
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" className="rounded-xl" disabled>
                  <ArrowLeft className="mr-1.5 h-4 w-4" /> Newer
                </Button>
              )}
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              {page < totalPages ? (
                <Button asChild variant="outline" className="rounded-xl">
                  <Link href={pageHref(page + 1, search)}>
                    Older <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <Button variant="outline" className="rounded-xl" disabled>
                  Older <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}
