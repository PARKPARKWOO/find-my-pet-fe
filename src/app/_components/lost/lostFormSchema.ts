import { z } from "zod";

// datetime-local has no offset. Use local time, as in the original date picker.
export function parseLocalTime(value: string) {
  return value ? new Date(value) : undefined;
}

const coordinate = z.number({ error: "지도에서 실종 위치를 선택해 주세요." });

export const editFormSchema = z.object({
  title: z.string()
    .min(2, { message: "제목을 입력해 주세요." })
    .nonempty({ message: "제목은 필수 입력 항목입니다." }),
  phoneNum: z.string()
    .regex(/^010\d{8}$/, { message: "올바른 핸드폰 번호를 입력해 주세요." }),
  gratuity: z.string()
    .nonempty({ message: "사례금 없을 시 0을 입력해 주세요." }),
  gender: z.enum(["male", "female"]),
  description: z.string()
    .min(1, { message: "상세 설명을 입력해 주세요." })
    .nonempty({ message: "상세 설명은 필수 입력 항목입니다." }),
  place: z.string().nonempty({ message: "장소를 입력해 주세요." }),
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

export const registerFormSchema = editFormSchema.extend({
  images: z.array(z.custom<File>((file) =>
    typeof File !== "undefined" && file instanceof File,
  )).max(MAX_IMAGES).optional(),
  missingAnimalStatus: z.enum(["SEARCHING", "SEEN"], { error: "구분을 선택해 주세요." }),
});
