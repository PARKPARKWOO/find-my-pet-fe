import { z } from "zod";

// datetime-local has no offset. Use local time, as in the original date picker.
export function parseLocalTime(value: string) {
  return value ? new Date(value) : undefined;
}

const coordinate = z.number({ error: "지도에서 실종 위치를 선택해 주세요." });

// Provisional web write limit. The legacy storage schema is not known for every deployment.
export const POST_TEXT_LIMIT = 255;
export type PostEncoding = "multipart" | "json";

export function postTextLength(value: string, encoding: PostEncoding) {
  // Browsers serialize each multipart field's line break as CRLF. Don't mutate the draft.
  const encoded = encoding === "multipart" ? value.replace(/\r\n|\r|\n/g, "\r\n") : value;
  return Array.from(encoded).length;
}

type PostText = { title: string; place: string; description: string };

function textFields(encoding: PostEncoding, original?: PostText) {
  const field = (key: keyof PostText, label: string) => z.string()
    .refine(value => value.trim().length > 0, { message: `${label} 입력해 주세요.` })
    .refine(value => value === original?.[key] || postTextLength(value, encoding) <= POST_TEXT_LIMIT, {
      message: `${label} ${POST_TEXT_LIMIT}자 이내로 줄여 주세요.`,
    });
  return {
    title: field("title", "제목을").refine(value => postTextLength(value, encoding) >= 2, {
      message: "제목을 두 글자 이상 입력해 주세요.",
    }),
    place: field("place", "장소를"),
    description: field("description", "상세 설명을"),
  };
}

const postFields = z.object({
  phoneNum: z.string().trim()
    .refine(value => !value || /^010\d{8}$/.test(value), {
      message: "010으로 시작하는 숫자 11자리를 입력하거나 비워 주세요.",
    }).default(""),
  gratuity: z.string()
    .nonempty({ message: "사례금 없을 시 0을 입력해 주세요." }),
  gender: z.enum(["male", "female"]),
  time: z.date({
    error: (issue) => issue.input === undefined
      ? "시간을 입력해 주세요."
      : "올바른 날짜 형식을 입력해 주세요.",
  }).refine((date) => date < new Date(), {
    message: "시간은 현재보다 이전이어야 합니다.",
  }),
  chatURL: z.string().nullish(),
  customNickname: z.string().nullish(),
  animalType: z.enum(["DOG", "CAT", "OTHER"]),
  breedId: z.string().nullish(),
  lat: coordinate,
  lng: coordinate,
});

export function createEditFormSchema(original?: PostText) {
  return postFields.extend(textFields("json", original));
}

export const editFormSchema = createEditFormSchema();

// Reject partial or unrelated responses before initializing a full-replacement PUT.
export const editablePostSchema = z.object({
  id: z.string().optional(),
  isMine: z.literal(true),
  title: z.string(),
  phoneNum: z.string(),
  time: z.string().refine(value => Number.isFinite(Date.parse(value))),
  place: z.string(),
  coordinate: z.object({ lat: z.number(), lng: z.number() }),
  gender: z.enum(["male", "female"]),
  gratuity: z.number().int(),
  description: z.string(),
  openChatUrl: z.string().nullable(),
  missingAnimalStatus: z.enum(["SEARCHING", "SEEN", "FOUND"]),
  animalType: z.enum(["DOG", "CAT", "OTHER"]),
  breedId: z.string().nullable(),
});

const MAX_IMAGES = 3;

export function appendImages(selected: File[] = [], added: File[]) {
  if (selected.length + added.length > MAX_IMAGES) return null;
  return [...selected, ...added];
}

export function removeImage(selected: File[] = [], index: number) {
  return selected.filter((_, position) => position !== index);
}

// The image element owns its URL. Loading or detaching it never writes form state.
export function attachImagePreview(element: HTMLImageElement, file: File) {
  const url = URL.createObjectURL(file);
  element.src = url;
  return () => URL.revokeObjectURL(url);
}

export function createImageFormData(images: File[] = []) {
  const body = new FormData();
  for (const image of images) body.append("image", image);
  return body;
}

export const IMAGE_FORMAT_HINT = "파일이 비어 있거나 사진 형식을 확인할 수 없어요. 다른 사진을 선택해 주세요.";

export function validImageFile(file: unknown): file is File {
  return typeof File !== "undefined" && file instanceof File &&
    file.size > 0 && (file.type ? file.type.startsWith("image/") && file.type !== "image/svg+xml"
      : /\.(?:jpe?g|png|gif|webp|heic|heif|avif|bmp|tiff?)$/i.test(file.name));
}

export const registerFormSchema = postFields.extend({
  ...textFields("multipart"),
  images: z.array(z.custom<File>(validImageFile, { message: IMAGE_FORMAT_HINT })).max(MAX_IMAGES).optional(),
  missingAnimalStatus: z.enum(["SEARCHING", "SEEN"], { error: "구분을 선택해 주세요." }),
});
