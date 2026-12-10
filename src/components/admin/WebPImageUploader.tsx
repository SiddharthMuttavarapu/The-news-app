"use client";

import { useState } from "react";
import imageCompression from "browser-image-compression";
import { Upload, X, Loader2, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface WebPImageUploaderProps {
  clubId: string;
  eventSlug: string;
  folder: "poster" | "during" | "after";
  multiple?: boolean;
  value: string[];
  onChange: (urls: string[]) => void;
  label: string;
  hint?: string;
}

export function WebPImageUploader({
  clubId,
  eventSlug,
  folder,
  multiple = false,
  value,
  onChange,
  label,
  hint,
}: WebPImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setErrorMsg(null);
    setStatusMsg(null);
    setUploading(true);

    try {
      const supabase = createClient();
      const uploadedUrls: string[] = [];
      let totalOriginalKb = 0;
      let totalCompressedKb = 0;

      const fileList = multiple ? Array.from(files) : [files[0]];
      const safeSlug = (eventSlug || "draft-event").replace(/[^a-z0-9-]/gi, "-");
      const safeClub = clubId || "general";

      for (const file of fileList) {
        totalOriginalKb += Math.round(file.size / 1024);

        const compressed = await imageCompression(file, {
          maxSizeMB: 0.28,
          maxWidthOrHeight: 1600,
          useWebWorker: true,
          fileType: "image/webp",
          initialQuality: 0.84,
        });

        totalCompressedKb += Math.round(compressed.size / 1024);

        const fileName = `${folder}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 7)}.webp`;
        const storagePath = `${safeClub}/${safeSlug}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("campus-media")
          .upload(storagePath, compressed, {
            cacheControl: "31536000",
            contentType: "image/webp",
            upsert: false,
          });

        if (uploadError) {
          throw new Error(uploadError.message);
        }

        const { data: publicData } = supabase.storage
          .from("campus-media")
          .getPublicUrl(storagePath);

        uploadedUrls.push(publicData.publicUrl);
      }

      if (multiple) {
        onChange([...value, ...uploadedUrls]);
      } else {
        onChange(uploadedUrls);
      }

      setStatusMsg(
        `Compressed ${totalOriginalKb} KB -> ${totalCompressedKb} KB WebP`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Image compression/upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  const removeAt = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label
          className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider"
          style={{ color: "var(--text-ink)" }}
        >
          {label}
        </label>
        {hint && (
          <span
            className="font-mono-meta text-[10px]"
            style={{ color: "var(--text-muted)" }}
          >
            {hint}
          </span>
        )}
      </div>

      {/* Upload Dropzone */}
      <label
        className="flex cursor-pointer items-center justify-center gap-2.5 border border-dashed px-4 py-4 transition-colors hover:opacity-85"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-hairline)",
        }}
      >
        {uploading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="font-mono-meta text-xs uppercase tracking-wider">
              Compressing to WebP &amp; Uploading...
            </span>
          </>
        ) : (
          <>
            <Upload
              className="h-4 w-4"
              style={{ color: "var(--accent-crimson)" }}
            />
            <span className="font-mono-meta text-xs uppercase tracking-wider">
              {multiple
                ? "Select Gallery Photos (Auto WebP ~250 KB)"
                : "Upload Poster Image (Auto WebP ~250 KB)"}
            </span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          multiple={multiple}
          disabled={uploading}
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="hidden"
        />
      </label>

      {statusMsg && (
        <p className="font-mono-meta flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{statusMsg}</span>
        </p>
      )}

      {errorMsg && (
        <p className="font-mono-meta text-[11px] text-red-600 dark:text-red-400">
          {errorMsg}
        </p>
      )}

      {/* Previews */}
      {value.length > 0 && (
        <div
          className={`grid gap-2.5 ${
            multiple ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1"
          }`}
        >
          {value.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group relative overflow-hidden border"
              style={{
                borderColor: "var(--border-hairline)",
                backgroundColor: "var(--bg-subtle)",
              }}
            >
              <img
                src={url}
                alt={`${folder} preview ${idx + 1}`}
                className={
                  multiple
                    ? "h-28 w-full object-cover"
                    : "h-44 w-full object-cover"
                }
              />
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label="Remove image"
                className="absolute right-1.5 top-1.5 border bg-black/75 p-1 text-white hover:bg-black cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

