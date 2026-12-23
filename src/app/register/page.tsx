'use client'

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import LostDescriptionField from "@/app/_components/lost/LostDescriptionField";
import { PostWriteNotice, usePostWrite } from "@/app/_components/lost/LostPostWrite";
import CoordinatePicker from "@/app/_components/lost/CoordinatePicker";
import LostPhoneField from "@/app/_components/lost/LostPhoneField";
import { useCallback, useState } from "react";
import { formatTimeToISOString } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import apiClient from "@/lib/api";
import useIsLoginStore from "@/store/loginStore";
import BreedSelect from "@/app/_components/BreedSelect";
import { ANIMAL_TYPE_LABEL, ANIMAL_TYPES } from "@/lib/animalType";
import {
  appendImages,
  attachImagePreview,
  createImageFormData,
  IMAGE_FORMAT_HINT,
  parseLocalTime,
  registerFormSchema as formSchema,
  removeImage,
  validImageFile,
} from "@/app/_components/lost/lostFormSchema";

export default function LostPetRegister() {
  const isAdmin = useIsLoginStore(state => state.profile?.role === "ROLE_ADMIN");
  const router = useRouter()
  const {toast} = useToast()
  const form = useForm<z.input<typeof formSchema>, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: "", phoneNum: "", place: "", description: "", animalType: "DOG", breedId: null },
  });
  const [gratuity, setGratuity] = useState<"reward"|"negotiable"|"none">("none");
  const { setValue } = form;
  const [animalType, lat, lng, place] = useWatch({
    control: form.control,
    name: ["animalType", "lat", "lng", "place"],
  });
  const onCoordinateChange = useCallback((latitude: number, longitude: number) => {
    setValue("lat", latitude, { shouldValidate: true });
    setValue("lng", longitude, { shouldValidate: true });
  }, [setValue]);
  const [error, setError] = useState<string | null>(null);
  const { save, pending, problem } = usePostWrite();

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (error) return;
    const formData = createImageFormData(values.images);

    // The legacy endpoint requires a string even when no number was entered.
    // Keep personal data in multipart fields, out of the request URL.
    const fields = {
      title: values.title,
      phoneNum: values.phoneNum,
      time: formatTimeToISOString(values.time),
      place: values.place,
      gender: values.gender,
      gratuity: values.gratuity,
      description: values.description,
      missingAnimalStatus: values.missingAnimalStatus,
      animalType: values.animalType ?? "DOG",
      lat: String(values.lat),
      lng: String(values.lng),
    };
    for (const [name, value] of Object.entries(fields)) formData.append(name, value);
    if (values.customNickname) formData.append("customNickname", values.customNickname);
    if (values.chatURL?.trim()) formData.append("openChatUrl", values.chatURL.trim());
    if (values.breedId) formData.append("breedId", values.breedId);

    const saved = await save(() => apiClient.post("/post", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 30000,
    }));
    if (!saved) return;
    toast({ title: "등록 완료", description: "게시글이 등록되었습니다." });
    router.replace('/');
  };

  return (
    <div className="flex justify-center">
      <div className="w-[768px]">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <fieldset className="min-w-0 space-y-8" disabled={pending}>
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>제목</FormLabel>
                  <FormControl>
                    <Input placeholder="글의 제목을 입력해 주세요." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="animalType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>동물 종</FormLabel>
                  <FormControl>
                    <div className="flex gap-2">
                      {ANIMAL_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          className={`px-4 py-2 rounded-md text-sm border ${
                            field.value === t
                              ? "bg-action-primary text-content-inverse border-action-primary"
                              : "bg-surface-raised text-content-secondary border-border hover:bg-surface-canvas"
                          }`}
                          onClick={() => {
                            field.onChange(t);
                            setValue("breedId", null);
                          }}
                        >
                          {ANIMAL_TYPE_LABEL[t]}
                        </button>
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="breedId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    품종
                    <span className="text-xs text-content-muted ml-1">(선택)</span>
                  </FormLabel>
                  <FormControl>
                    <BreedSelect
                      animalType={animalType ?? "DOG"}
                      value={field.value ?? null}
                      onChange={(id) => field.onChange(id)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isAdmin &&
            <FormField
              control={form.control}
              name="customNickname"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>닉네임</FormLabel>
                  <FormControl>
                    <Input placeholder="닉네임을 입력해주세요." {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />}

            <div className="grid gap-6 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="phoneNum"
                render={({ field }) => <LostPhoneField field={field} />}
              />

              <FormField
                control={form.control}
                name="gratuity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>사례금 (만원 단위)</FormLabel>
                    <FormControl>
                    <div className="flex gap-2">
                    <Select
                      onValueChange={(value: "reward" | "negotiable" | "none") => {
                        setGratuity(value);
                        // 선택된 값에 따라 적절한 값을 넘김
                        if (value === "negotiable") {
                          field.onChange("-1");
                        } else if (value === "none") {
                          field.onChange("0");
                        } else {
                          field.onChange(""); // "reward" 선택 시 빈 값 (사용자 입력을 기다림)
                        }
                      }}
                    >
                          <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="선택" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="negotiable">협의</SelectItem>
                            <SelectItem value="none">없음</SelectItem>
                            <SelectItem value="reward">사례금</SelectItem>
                          </SelectContent>
                        </Select>
                        {gratuity === "reward" && (
                          <Input
                            type="number"
                            placeholder="사례금 입력 (만원)"
                            {...field}
                          />
                        )}
                    </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-3 gap-6">
            <FormField
                control={form.control}
                name="missingAnimalStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>구분</FormLabel>
                    <FormControl>
                    <div className="flex gap-2">
                      <Select onValueChange={(value) => field.onChange(value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="선택" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="SEARCHING">실종</SelectItem>
                          <SelectItem value="SEEN">목격</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="time"
                render={({ field }) => (
                  <FormItem className="flex min-w-0 flex-col gap-2">
                    <FormLabel className="text-left">실종 시간</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        step={1}
                        className="min-w-0"
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        onChange={(event) => field.onChange(parseLocalTime(event.currentTarget.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>성별</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex gap-3"
                      >
                        <FormItem className="flex items-center space-x-1 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="female" />
                          </FormControl>
                          <FormLabel>암컷</FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-1 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="male" />
                          </FormControl>
                          <FormLabel>수컷</FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="place"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>실종 장소</FormLabel>
                  <FormControl>
                    <Input placeholder="정확한 주소를 입력해 주세요." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="lat"
              render={() => (
                <FormItem>
                  <FormLabel>지도에서 위치 선택</FormLabel>
                  <FormControl>
                    <CoordinatePicker
                      value={
                        typeof lat === "number" && typeof lng === "number"
                          ? { lat, lng }
                          : null
                      }
                      onChange={onCoordinateChange}
                      address={place}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => <LostDescriptionField field={field} encoding="multipart" />}
            />

              <FormField
                control={form.control}
                name="chatURL"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>오픈채팅 URL</FormLabel>
                    <FormControl>
                      <Input placeholder="오픈채팅 URL을 입력해 주세요." {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

            <FormField
              control={form.control}
              name="images"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>사진</FormLabel>
                  <div className="rounded-md border border-forest/20 bg-forest/5 p-3 text-xs text-content-secondary space-y-1">
                    <p className="font-medium text-forest">찾을 확률을 높이는 사진 가이드</p>
                    <ul className="list-disc pl-5 space-y-0.5">
                      <li><b>정면 얼굴</b> 1장 + <b>전신 측면</b> 1장은 꼭 포함해 주세요. AI 유사도 매칭에 가장 중요합니다.</li>
                      <li><b>밝은 자연광</b>에서 찍은 최근 사진이 좋아요. 어둡거나 흐릿한 사진은 목격자 식별이 어렵습니다.</li>
                      <li><b>특징(무늬·흉터·털 색 구분선·목걸이)</b>이 잘 보이도록 가까이서 한 장 더 추가하면 좋아요.</li>
                      <li>다른 사람·사물과 <b>함께 찍힌 사진</b>이나 <b>얼굴이 가려진 사진</b>은 피해 주세요.</li>
                      <li>JPG, JPEG, PNG, GIF 사진을 최대 3장까지 올릴 수 있어요.</li>
                    </ul>
                  </div>
                  <FormControl>
                    <Input
                      type="file"
                      accept="image/*"
                      multiple
                      name={field.name}
                      ref={field.ref}
                      disabled={form.formState.isSubmitting}
                      onChange={(event) => {
                        const files = Array.from(event.currentTarget.files ?? []);
                        event.currentTarget.value = "";
                        if (!files.length) return;
                        if (!files.every(validImageFile)) {
                          setError(`${IMAGE_FORMAT_HINT} 이번에 선택한 사진은 추가하지 않았어요.`);
                          return;
                        }
                        const next = appendImages(form.getValues("images"), files);
                        if (!next) {
                          setError("최대 3장까지 등록할 수 있어요. 이번에 선택한 사진은 추가하지 않았어요.");
                          return;
                        }
                        field.onChange(next);
                        setError(null);
                      }}
                    />
                  </FormControl>
                  {error && (
                    <div role="alert" className="text-sm text-action-destructive">
                      <p>{error}</p>
                      <button type="button" className="underline" onClick={() => setError(null)}>
                        추가하지 않고 계속하기
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-4 mt-4">
                    {field.value?.map((file, index) => (
                      <button
                        key={index}
                        type="button"
                        aria-label={`사진 ${index + 1} 삭제`}
                        disabled={form.formState.isSubmitting}
                        onClick={() => {
                          field.onChange(removeImage(form.getValues("images"), index));
                          setError(null);
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에만 있는 파일 미리보기 */}
                        <img
                          ref={(element) => element ? attachImagePreview(element, file) : undefined}
                          alt={`미리보기 ${index + 1}`}
                          className="w-full h-auto"
                        />
                        삭제
                      </button>
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <PostWriteNotice problem={problem} />
            <div className="w-full flex justify-end">
              <Button type="submit" size="lg" variant="default" disabled={!!error || pending || form.formState.isSubmitting}>
                {pending ? "등록 중…" : "등록하기"}
              </Button>
            </div>
            </fieldset>
          </form>
        </Form>
      </div>
    </div>
  );
}
