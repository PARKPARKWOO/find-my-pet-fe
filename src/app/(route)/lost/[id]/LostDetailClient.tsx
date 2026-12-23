"use client";
import { lostPhotoSrc, sharePhotoSrc } from "@/lib/lostPhoto";
import { Button } from "@/app/_components/ui/button";
import { ArrowLeft, Printer, SquareArrowOutUpRight } from "lucide-react";
import Image from "@/app/_components/lost/PostPhoto";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MapFirst } from "@/app/_components/MapFirst";
import SearchRadiusMap from "@/app/_components/lost/SearchRadiusMap";
import TimePhaseBanner from "@/app/_components/lost/TimePhaseBanner";
import LongTermGuideBlock from "@/app/_components/lost/LongTermGuideBlock";
import SimilarCandidatesSection from "@/app/_components/lost/SimilarCandidatesSection";
import FlyerManagementSection from "@/app/_components/lost/FlyerManagementSection";
import SightingSection from "@/app/_components/lost/SightingSection";
import FlyerPrintDialog from "@/app/_components/lost/FlyerPrintDialog";
import BookmarkButton from "@/app/_components/lost/BookmarkButton";
import ShareButtons from "@/app/_components/share/ShareButtons";
import type { AnimalType } from "@/types/breed";
import { formatDateToKorean, parseGratuityValue } from "@/lib/utils";

import type { LostSummary } from "@/lib/lostDetail";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import apiClient from "@/lib/api";

interface ILost{
  author: string;
  description: string;
  gender: 'male' | 'female';
  gratuity: number;
  imageUrls:  {
    id: string;
    image: string;
  }[];
  phoneNum: string | null;
  place: string;
  time: string;
  title: string;
  isMine: boolean;
  openChatUrl: string | null;
  missingAnimalStatus: "SEARCHING" | "FOUND" | "SEEN";
  coordinate?: { lat: number; lng: number };
  animalType?: AnimalType;
  breedId?: string | null;
}

export default function LostDetail({ params, summary }: { params: { id: string }; summary: LostSummary }) {
  const router = useRouter()
  const {toast} = useToast()
  const [post, setPost] = useState<ILost>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    apiClient.get(`/post/${params.id}`, { signal }).then(({ data }) => {
      if (signal.aborted) return
      if (!data?.data) {
        setFailed(true)
        return
      }
      setPost(data.data)
    }).catch(() => {
      if (!signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [params.id])

  const removePost = async (id:string) => {
    try {
      await apiClient.delete(`/post/${id}`)
    } catch {
      toast({
        variant: "destructive",
        title: "삭제됐는지 확인하지 못했어요.",
        description: "새로고침한 뒤에도 글이 보이면 다시 시도해 주세요.",
      })
      return
    }
    toast({
      title: "삭제 완료",
      description: "실종 게시글이 삭제되었습니다.",
    })
    router.push('/')
  }

  if (failed) return (
    <div role="status" className="px-4 py-12 text-center">
      <p>실종 소식을 불러오지 못했어요.</p>
      <Button className="mt-4" onClick={() => window.location.reload()}>다시 시도</Button>
    </div>
  )
  // Only the anonymous summary is rendered before the viewer-specific request.
  if (!post) return (
    <article className="mx-auto max-w-2xl space-y-4 py-6 [overflow-wrap:anywhere]">
      <p className="text-sm text-content-secondary">
        {{ FOUND: "가족을 만났어요", SEEN: "목격 소식", SEARCHING: "실종 소식" }[summary.missingAnimalStatus]}
      </p>
      <h1 className="text-2xl font-bold text-content-primary">{summary.title}</h1>
      {summary.description && <p className="leading-relaxed">{summary.description}</p>}
      <Link href="/lost" className="inline-block text-forest underline">실종 소식 목록</Link>
    </article>
  )
  const firstPhoto = post.imageUrls?.[0]?.image;
  const closed = post.missingAnimalStatus === "FOUND"
  const phone = closed ? "" : post.phoneNum?.trim() ?? ""
  const chat = closed ? "" : post.openChatUrl?.trim() ?? ""
  const canReport = !closed && !!post.coordinate
  return (
    <div className="w-full h-full mb-[100px]">
      <h1 className="mb-4 text-2xl font-bold text-content-primary [overflow-wrap:anywhere]">{post.title}</h1>
      <div className="w-full flex justify-between mb-4">
        <Link href="/">
          <Button size="icon">
            <ArrowLeft />
          </Button>
        </Link>
        <div className="flex flex-wrap justify-end gap-2 items-center">
          {!post.isMine && <BookmarkButton postId={params.id} status={post.missingAnimalStatus} />}
          {chat.startsWith("https://open.kakao.com/") && (
            <Button asChild className="flex gap-2 items-center">
              <a target="_blank" rel="noopener noreferrer" href={chat}>
                오픈 채팅 <SquareArrowOutUpRight size={16} aria-hidden />
              </a>
            </Button>
          )}
          {
            post.isMine &&
            <div className="flex flex-wrap justify-end gap-2">
              {!closed && <FlyerPrintDialog
                postId={params.id}
                title={post.title}
                description={post.description}
                phoneNum={phone}
                canReport={canReport}
                place={post.place}
                time={post.time}
                thumbnail={firstPhoto && lostPhotoSrc(params.id, firstPhoto)}
                gratuity={post.gratuity}
                missingAnimalStatus={post.missingAnimalStatus}
              >
                <Button variant="outline" className="flex gap-2 items-center"><Printer size={16}/><span>전단지 QR</span></Button>
              </FlyerPrintDialog>}
              <Button onClick={() => router.push(`/edit/${params.id}`)}>수정</Button>
              <Button variant="destructive" onClick={() => removePost(params.id)}>삭제</Button>
            </div>
          }
        </div>
      </div>
      {post.missingAnimalStatus === "FOUND" && <div className="w-full flex justify-center items-center bg-forest/10 text-forest-strong py-4 my-4 rounded-xl font-bold">가족을 만나 완료된 게시물이에요.</div>}
      {post.missingAnimalStatus !== "FOUND" && (
        <div className="mb-4">
          <ShareButtons
            contentType="LOST"
            title={`🚨 실종동물을 찾습니다 — ${post.title}`}
            description={`${post.place} · ${formatDateToKorean(post.time)} 실종. ${post.description}`}
            url={`https://findmypet.platformholder.site/lost/${params.id}`}
            imageUrl={firstPhoto && sharePhotoSrc(params.id, firstPhoto)}
            daangnText={[
              `🚨 실종동물을 찾습니다`,
              `🐾 ${post.title}`,
              `📍 실종 장소: ${post.place}`,
              `🕐 실종 시각: ${formatDateToKorean(post.time)}`,
              ``,
              post.description.slice(0, 150),
              ``,
              `목격하셨다면 링크에서 제보 부탁드립니다 🙏`,
              `https://findmypet.platformholder.site/lost/${params.id}`,
            ].join("\n")}
          />
        </div>
      )}
      <div className="flex flex-col w-full h-full gap-10">
        <div className="flex w-full sm:justify-between sm:flex-row sm:items-start items-center flex-col gap-6">
          {
            post.imageUrls.length !== 0 ?
            <Carousel className="w-full max-w-xs">
              <CarouselContent>
                {post.imageUrls.map((_, index) => (
                  <CarouselItem key={index}>
                  <div className="w-[300px] h-[300px] rounded-md relative">
                      <Image
                        src={lostPhotoSrc(params.id, post.imageUrls[index].image)}
                        fill
                        sizes="300px"
                        alt={`${post.title} 사진 ${index + 1}`}
                        className="rounded-lg object-contain"
                      />
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious />
              <CarouselNext />
            </Carousel>
            :
            <div className="h-[300px] w-[300px] rounded-xl flex flex-col gap-2 justify-center items-center bg-surface-canvas text-content-muted">
              <span className="text-sm font-medium">등록된 사진이 없어요</span>
            </div>
          }
          <div className="flex flex-col sm:h-full sm:justify-between sm:gap-0 gap-2">
            <div className="flex justify-between items-center w-[300px]">
              <span className="text-sm font-medium text-content-secondary">작성자</span>
              <div className="w-[250px] h-[50px] rounded-md border border-border bg-surface-raised flex justify-center items-center p-2 text-sm text-content-primary ">{post.author}</div>
            </div>
            {phone ? (
              <div className="flex justify-between items-center w-[300px]">
                <span className="text-sm font-medium text-content-secondary">연락처</span>
                <div className="w-[250px] h-[50px] rounded-md border border-border bg-surface-raised flex justify-center items-center p-2 text-sm text-content-primary">{phone}</div>
              </div>
            ) : canReport && (
              <div className="w-[300px] rounded-md bg-forest/5 p-3 text-sm">
                <a className="font-bold text-forest-strong underline underline-offset-4" href="#sightings">
                  목격 제보하러 가기
                </a>
                <p className="mt-1 text-content-secondary">로그인 후 목격한 장소에서 현재 위치를 제보할 수 있어요.</p>
              </div>
            )}
            <div className="flex justify-between items-center w-[300px]">
              <span className="text-sm font-medium text-content-secondary">위치</span>
              <div className="w-[250px] h-[50px] rounded-md border border-border bg-surface-raised flex justify-center items-center p-2 text-sm text-content-primary ">
                {post.place}
              </div>
            </div>
            <div className="flex justify-between items-center w-[300px]">
              <span className="text-sm font-medium text-content-secondary">날짜</span>
              <div className="w-[250px] h-[50px] rounded-md border border-border bg-surface-raised flex justify-center items-center p-2 text-sm text-content-primary ">{formatDateToKorean(post.time)}</div>
            </div>
            <div className="flex justify-between items-center w-[300px]">
              <span className="text-sm font-medium text-content-secondary">사례금</span>
              <div className="w-[250px] h-[50px] rounded-md border border-border bg-surface-raised flex justify-center items-center p-2 text-sm text-content-primary ">{parseGratuityValue(post.gratuity, post.missingAnimalStatus)}</div>
            </div>
          </div>
        </div>

        <div className="w-full py-4 rounded-xl border border-forest/20 bg-forest/5 whitespace-pre-wrap [overflow-wrap:anywhere] px-4 text-sm leading-relaxed text-content-primary">
          {post.description}
        </div>

        <TimePhaseBanner missingTime={post.time} />

        <div className="w-full flex flex-col rounded-xl border border-border bg-surface-raised p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold tracking-tight text-content-primary">탐색 범위</h2>
            <span className="text-xs text-content-muted">{post.place}</span>
          </div>
          {post.coordinate ? (
            <SearchRadiusMap
              lat={post.coordinate.lat}
              lng={post.coordinate.lng}
              missingTime={post.time}
              animalType={post.animalType ?? "DOG"}
              breedId={post.breedId}
              postId={params.id}
            />
          ) : (
            <div className="w-full h-[400px]">
              <MapFirst address={post.place} />
            </div>
          )}
        </div>

        <LongTermGuideBlock missingTime={post.time} place={post.place} />

        {canReport && post.coordinate && (
          <div id="sightings" tabIndex={-1} className="scroll-mt-24">
            <SightingSection postId={params.id} center={post.coordinate} />
          </div>
        )}

        {post.isMine && post.coordinate && (
          <FlyerManagementSection
            postId={params.id}
            center={{ lat: post.coordinate.lat, lng: post.coordinate.lng }}
          />
        )}

        <SimilarCandidatesSection postId={params.id} />
      </div>
    </div>
  );
}
