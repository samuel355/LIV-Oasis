import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPool } from "@/lib/db";
import ClientDate from "@/app/components/client-date";
import CommunityEventDetailActions from "../community-event-detail-actions";
import CommunityEventImageViewer from "../community-event-image-viewer";

export default async function CommunityEventDetailsPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const result = await getPool().query(
    `SELECT e.*, creator.full_name AS creator_name, creator.email AS creator_email,
            COALESCE((SELECT json_agg(json_build_object('id', image.id, 'image_url', image.image_url) ORDER BY image.sort_order, image.created_at)
                      FROM community_event_images image WHERE image.event_id = e.id), '[]') AS images
     FROM community_events e
     LEFT JOIN users creator ON creator.id = e.created_by
     WHERE e.id = $1 AND e.institution_id = $2`,
    [params.id, session.institutionId],
  );
  const post = result.rows[0];
  if (!post) notFound();
  const images = (post.images || []) as { id: string; image_url: string }[];
  const viewerImages = [
    ...(post.cover_image_url
      ? [
          {
            id: `${post.id}-cover`,
            url: post.cover_image_url,
            alt: `${post.title} cover image`,
          },
        ]
      : []),
    ...images.map(
      (image: { id: string; image_url: string }, index: number) => ({
        id: image.id,
        url: image.image_url,
        alt: `${post.title} gallery image ${index + 2}`,
      }),
    ),
  ];

  return (
    <main className="app-shell">
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Cultural &amp; Community Blog</span>
            <h1>Community story</h1>
          </div>
          <div className="topbar-actions">
            <CommunityEventDetailActions
              eventId={post.id}
              canEdit={true}
              canAdmin={[
                "super_admin",
                "administrator",
                "institution_admin",
              ].includes(session.role)}
            />
            <a className="text-button" href="/community-events">
              ← Back to blog
            </a>
          </div>
        </header>
        <div className="page-body community-detail-page">
          <article className="community-article">
            <a className="text-button article-back" href="/community-events">
              ← All community posts
            </a>
            <CommunityEventImageViewer images={viewerImages} />
            <div className="article-content">
              <div className="blog-card-top">
                <span className="status-pill">{post.category}</span>
                <ClientDate value={post.event_date} mode="date" />
              </div>
              <h2>{post.title}</h2>
              <p className="article-summary">{post.summary}</p>
              <div className="article-author">
                <span className="blog-author-avatar">
                  {(post.creator_name || "LIV")
                    .split(/\s+/)
                    .map((part: string) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <div>
                  <strong>{post.creator_name || "LIV Oasis team"}</strong>
                  <span>
                    {post.creator_email || "Community care team"} ·{" "}
                    {post.location || "Location not recorded"}
                  </span>
                </div>
              </div>
              <div className="article-sections">
                <section>
                  <span className="eyebrow">Participants</span>
                  <p>{post.participants || "No participants recorded."}</p>
                </section>
                <section>
                  <span className="eyebrow">Reflections and outcomes</span>
                  <p>{post.reflections || "No reflections recorded."}</p>
                </section>
              </div>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
