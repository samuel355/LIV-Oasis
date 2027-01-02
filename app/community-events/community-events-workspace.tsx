"use client";

import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import ConfirmDialog from "@/app/components/confirm-dialog";
import ClientDate from "@/app/components/client-date";
import ActionToast from "@/app/components/action-toast";
import TableActionMenu from "@/app/components/table-action-menu";
import DatePicker from "@/app/components/date-picker";

type EventRecord = Record<string, string | null> & { id: string };
type ExistingImage = { id: string; image_url: string; deletable?: boolean };
const MAX_IMAGES_PER_POST = 5;

export default function CommunityEventsWorkspace({
  initialEvents,
  canEdit,
  canAdmin,
}: {
  initialEvents: EventRecord[];
  canEdit: boolean;
  canAdmin: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [events, setEvents] = useState(initialEvents);
  const [editing, setEditing] = useState<EventRecord | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [existingImages, setExistingImages] = useState<ExistingImage[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [confirmId, setConfirmId] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function openEditor(event: EventRecord = { id: "" }) {
    setEditing(event);
    setImages([]);
    const rawImages = (event as EventRecord & { images?: unknown }).images;
    const galleryImages = Array.isArray(rawImages)
      ? rawImages.filter(
          (image): image is ExistingImage =>
            Boolean(
              image &&
                typeof image === "object" &&
                "id" in image &&
                "image_url" in image &&
                typeof image.id === "string" &&
                typeof image.image_url === "string",
            ),
        )
      : [];
    if (
      event.cover_image_url &&
      !galleryImages.some((image) => image.image_url === event.cover_image_url)
    ) {
      galleryImages.unshift({
        id: `cover-${event.id}`,
        image_url: event.cover_image_url,
        deletable: false,
      });
    }
    setExistingImages(galleryImages);
    setImagePreviews([]);
    setError("");
  }

  useEffect(() => {
    const editId = searchParams.get("edit");
    const event = editId
      ? events.find((item) => item.id === editId)
      : undefined;
    if (event) {
      openEditor(event);
      window.history.replaceState(null, "", pathname);
    }
  }, [events, pathname, searchParams]);

  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const availableSlots =
      MAX_IMAGES_PER_POST - existingImages.length - images.length;
    const files = Array.from(event.target.files || []).slice(0, availableSlots);
    if (files.length < (event.target.files?.length ?? 0)) {
      setError(`A blog post can have a maximum of ${MAX_IMAGES_PER_POST} images`);
    }
    if (!files.length) {
      event.target.value = "";
      return;
    }
    setImages((current) => [...current, ...files]);
    setImagePreviews((current) => [
      ...current,
      ...files.map((file) => URL.createObjectURL(file)),
    ]);
    event.target.value = "";
  }

  function removeSelectedImage(index: number) {
    URL.revokeObjectURL(imagePreviews[index]);
    setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setImagePreviews((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  async function removeExistingImage(imageId: string) {
    const existingImage = existingImages.find((image) => image.id === imageId);
    if (!existingImage?.deletable) return;
    const response = await fetch(
      `/api/community-events/image?id=${encodeURIComponent(imageId)}`,
      { method: "DELETE" },
    );
    if (!response.ok) {
      const result = (await response.json()) as { error?: string };
      setError(result.error ?? "Unable to delete image");
      return;
    }
    setExistingImages((current) =>
      current.filter((image) => image.id !== imageId),
    );
  }

  async function uploadImages(eventId: string) {
    for (const image of images) {
      const presign = await fetch("/api/community-events/image", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventId,
          fileName: image.name,
          mimeType: image.type,
          sizeBytes: image.size,
        }),
      });
      const result = (await presign.json()) as {
        uploadUrl?: string;
        error?: string;
      };
      if (!presign.ok || !result.uploadUrl)
        throw new Error(result.error ?? "Unable to prepare image upload");
      const upload = await fetch(result.uploadUrl, {
        method: "PUT",
        headers: { "content-type": image.type },
        body: image,
      });
      if (!upload.ok) throw new Error("Image upload failed");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const response = await fetch("/api/community-events", {
      method: editing?.id ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        editing?.id ? { ...values, id: editing.id } : values,
      ),
    });
    const result = (await response.json()) as { id?: string; error?: string };
    if (!response.ok || (!result.id && !editing?.id)) {
      setError(result.error ?? "Unable to save community post");
      setSaving(false);
      return;
    }
    const eventId = editing?.id || result.id;
    try {
      if (eventId && images.length) await uploadImages(eventId);
      setEditing(null);
      setImages([]);
      setExistingImages([]);
      setNotice(
        editing?.id
          ? "Community post updated successfully."
          : "Community post published successfully.",
      );
      router.refresh();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Post saved, but image upload failed",
      );
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    setDeleting(true);
    setError("");
    const response = await fetch(
      `/api/community-events?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
    if (response.ok) {
      setEvents((current) => current.filter((item) => item.id !== id));
      setConfirmId("");
      setNotice("Community post deleted successfully.");
      router.refresh();
    } else {
      const result = (await response.json()) as { error?: string };
      setError(result.error ?? "Unable to delete community post");
    }
    setDeleting(false);
  }

  return (
    <main className="app-shell">
      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Shared community journal</span>
            <h1>Cultural &amp; Community Blog</h1>
          </div>
          {canEdit ? (
            <button className="primary-button" onClick={() => openEditor()}>
              + Create blog post
            </button>
          ) : (
            <a className="text-button" href="/">
              ← Back to overview
            </a>
          )}
        </header>
        <div className="page-body community-blog-page">
          {(notice || error) && (
            <ActionToast
              message={notice || error}
              tone={error ? "error" : "success"}
            />
          )}
          <div className="heading-row">
            <div>
              <span className="eyebrow">Institution blog</span>
              <h2>Culture, community &amp; belonging</h2>
              <p className="page-intro">
                Share meaningful moments, celebrations, outings, and resident
                participation with the care team.
              </p>
            </div>
            <span className="status-pill ok">
              {events.length} {events.length === 1 ? "post" : "posts"}
            </span>
          </div>
          <section className="blog-grid">
            {events.length ? (
              events.map((item) => (
                <article className="blog-card" key={item.id}>
                  {item.cover_image_url && (
                    <img
                      className="blog-card-image"
                      src={item.cover_image_url}
                      alt=""
                    />
                  )}
                  {!item.cover_image_url && (
                    <div className="blog-card-image blog-card-image-placeholder">
                      <span>✦</span>
                    </div>
                  )}
                  <div className="blog-card-body">
                    <div className="blog-card-top">
                      <span className="status-pill">{item.category}</span>
                      <ClientDate value={item.event_date} mode="date" />
                    </div>
                    <a
                      className="blog-card-title"
                      href={`/community-events/${item.id}`}
                    >
                      <h3>{item.title}</h3>
                    </a>
                    <p>{item.summary || "No summary recorded."}</p>
                    <div className="blog-author">
                      <span className="blog-author-avatar">
                        {(item.creator_name || "LIV")
                          .split(/\s+/)
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                      <span>
                        <b>{item.creator_name || "LIV Oasis team"}</b>
                        <small>
                          {item.creator_email || "Community care team"} ·{" "}
                          {item.location || "Location not recorded"}
                        </small>
                      </span>
                    </div>
                    <div className="blog-card-footer">
                      <a
                        className="text-button"
                        href={`/community-events/${item.id}`}
                      >
                        Read post
                      </a>
                      <TableActionMenu
                        actions={[
                          {
                            label: "View post",
                            href: `/community-events/${item.id}`,
                          },
                          ...(canEdit
                            ? [
                                {
                                  label: "Edit",
                                  onSelect: () => openEditor(item),
                                },
                              ]
                            : []),
                          ...(canAdmin
                            ? [
                                {
                                  label: "Delete",
                                  danger: true,
                                  onSelect: () => setConfirmId(item.id),
                                },
                                {
                                  label: "Print",
                                  onSelect: () => window.print(),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-state compact">
                No cultural or community posts yet.
              </div>
            )}
          </section>
        </div>
      </section>
      {editing && (
        <div
          className="resident-modal-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving)
              setEditing(null);
          }}
        >
          <section
            className="resident-assignment-modal add-resident-modal"
            role="dialog"
            aria-modal="true"
          >
            <div className="resident-modal-head">
              <div>
                <span className="eyebrow">Community blog</span>
                <h3>{editing.id ? "Edit blog post" : "Create blog post"}</h3>
                <p className="modal-subtitle">
                  Add the story, context, and image your care team should
                  remember.
                </p>
              </div>
              <button
                className="icon-close"
                type="button"
                onClick={() => setEditing(null)}
                disabled={saving}
              >
                ×
              </button>
            </div>
            <form className="resident-form" onSubmit={submit}>
              <div className="form-grid">
                <label>
                  Post title
                  <input
                    name="title"
                    required
                    defaultValue={editing.title ?? ""}
                    placeholder="e.g. Indigenous Peoples Day celebration"
                  />
                </label>
                <label>
                  Event date
                  <DatePicker
                    name="eventDate"
                    required
                    defaultValue={
                      editing.event_date?.slice(0, 10) ??
                      new Date().toISOString().slice(0, 10)
                    }
                    ariaLabel="Choose event date"
                  />
                </label>
                <label>
                  Category
                  <select
                    name="category"
                    defaultValue={editing.category ?? "community"}
                  >
                    <option value="cultural">Cultural</option>
                    <option value="community">Community</option>
                    <option value="outing">Outing</option>
                    <option value="celebration">Celebration</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label>
                  Location
                  <input
                    name="location"
                    defaultValue={editing.location ?? ""}
                    placeholder="Where did it take place?"
                  />
                </label>
                <label className="full-span">
                  Short summary
                  <textarea
                    name="summary"
                    rows={3}
                    required
                    defaultValue={editing.summary ?? ""}
                    placeholder="A short introduction shown on the blog card..."
                  />
                </label>
                <label className="full-span">
                  Residents and participants
                  <textarea
                    name="participants"
                    rows={2}
                    defaultValue={editing.participants ?? ""}
                    placeholder="Who took part?"
                  />
                </label>
                <label className="full-span">
                  Reflections and outcomes
                  <textarea
                    name="reflections"
                    rows={4}
                    defaultValue={editing.reflections ?? ""}
                    placeholder="What happened, what did residents enjoy, and what was learned?"
                  />
                </label>
                <label className="full-span blog-image-input">
                  Post images
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={chooseImage}
                  />
                  <small>JPG, PNG, WEBP, or GIF · maximum 10 MB each</small>
                  {(existingImages.length > 0 || imagePreviews.length > 0) && (
                    <div className="blog-image-previews">
                      {existingImages.map((image) => (
                        <div className="blog-image-preview-card" key={image.id}>
                          <img src={image.image_url} alt="Post image" />
                          {image.deletable !== false && (
                            <button
                              type="button"
                              className="blog-image-remove"
                              onClick={() => removeExistingImage(image.id)}
                              aria-label="Delete image"
                              disabled={saving}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                      {imagePreviews.map((preview, index) => (
                        <div className="blog-image-preview-card" key={preview}>
                          <img src={preview} alt="Selected preview" />
                          <button
                            type="button"
                            className="blog-image-remove"
                            onClick={() => removeSelectedImage(index)}
                            aria-label="Remove selected image"
                            disabled={saving}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="blog-image-add"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={
                          saving ||
                          existingImages.length + imagePreviews.length >=
                            MAX_IMAGES_PER_POST
                        }
                        aria-label="Add another image"
                      >
                        <span>+</span>
                        <small>
                          {existingImages.length + imagePreviews.length >=
                          MAX_IMAGES_PER_POST
                            ? "Maximum reached"
                            : "Add image"}
                        </small>
                      </button>
                    </div>
                  )}
                  {existingImages.length === 0 && imagePreviews.length === 0 && (
                    <button
                      type="button"
                      className="blog-image-add blog-image-add-empty"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={saving}
                    >
                      <span>+</span> Add images
                    </button>
                  )}
                </label>
              </div>
              {error && <div className="form-error">{error}</div>}
              <div className="form-actions">
                <button
                  type="button"
                  className="modal-cancel-button"
                  onClick={() => setEditing(null)}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button className="primary-button" disabled={saving}>
                  {saving
                    ? images.length
                      ? "Publishing and uploading..."
                      : "Publishing..."
                    : editing.id
                      ? "Update post"
                      : "Publish post"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmId)}
        title="Delete blog post?"
        message="This community blog post will be permanently deleted."
        onCancel={() => setConfirmId("")}
        onConfirm={() => remove(confirmId)}
        busy={deleting}
      />
    </main>
  );
}
