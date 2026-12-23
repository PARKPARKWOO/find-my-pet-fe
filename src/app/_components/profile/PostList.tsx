'use client'
import { useEffect, useState } from "react"
import { Card } from "../ui/card";
import PostPhoto from "../lost/PostPhoto";
import { lostPhotoSrc } from "@/lib/lostPhoto";
import { Badge } from "../ui/badge";
import Link from "next/link";
import CardSkeleton from "../skeleton/CardSkeleton";
import apiClient from "@/lib/api";
import { formatDateToKorean } from "@/lib/utils";
import { Button } from "../ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "../ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface IPost{
    author: string;
    gratuity: number;
    place: string;
    thumbnail: string;
    time: string;
    title: string;
    id: string;
    missingAnimalStatus: "SEARCHING" | "FOUND" | "SEEN";
}

export default function PostList(){
    const {toast} = useToast()
    const [posts, setPosts] = useState<IPost[]>([])
    const [failed, setFailed] = useState(false)
    const [revision, setRevision] = useState(0)
    const [isLoading, setIsLoading] = useState(true);
    // Decided when the dialog opens, so that a late answer cannot turn the question around.
    const [target, setTarget] = useState<"FOUND" | "SEARCHING">("FOUND")
    const onSubmit = async (post: IPost, status: typeof target) => {
        const queryParams = new URLSearchParams({
            postId: post.id,
            missingAnimalStatus: status
          });

        try {
            await apiClient.patch(`/post/renewal-status?${queryParams.toString()}`)
        } catch {
            toast({
              variant: "destructive",
              title: "상태가 바뀌었는지 확인하지 못했어요.",
              description: "잠시 후 다시 시도해 주세요.",
            })
            return
        }
        setPosts(list => list.map(item => item.id === post.id ? { ...item, missingAnimalStatus: status } : item))
        toast({
          title: "수정 완료",
          description: status === "FOUND" ? "완료 상태로 바꿨어요." : "실종 상태로 바꿨어요.",
        })
      };
    
    useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        apiClient.get('/posts/mine', { signal, timeout: 10000 })
          .then(({ data }) => {
            if (signal.aborted) return
            if (data?.success !== true || !Array.isArray(data.data)) throw new Error()
            setPosts(data.data)
          })
          .catch(() => { if (!signal.aborted) setFailed(true) })
          .finally(() => { if (!signal.aborted) setIsLoading(false) })
        return () => controller.abort()
    }, [revision])

    if (failed) return (
        <div role="alert" className="flex flex-wrap items-center gap-2">
            작성한 글을 확인하지 못했어요. 다시 등록하기 전에 목록을 확인해 주세요.
            <Button onClick={() => { setFailed(false); setIsLoading(true); setRevision(value => value + 1); }}>다시 불러오기</Button>
        </div>
    )
    if(isLoading === true) return (
        <div className="flex justify-between w-full flex-wrap gap-6">
            <CardSkeleton/>
            <CardSkeleton/>
            <CardSkeleton/>
        </div>
    )
    if(posts.length === 0 && isLoading === false) return <span className="font-bold text-lg w-full text-center">💡 작성한 글이 없습니다.</span>

    return (
        <div className="w-full flex sm:flex-wrap sm:flex-row flex-col gap-8">
            {
                posts.map((post:IPost) => {
                    return (
                        
                            <Card className="min-h-[300px] sm:w-[250px] w-full hover:cursor-pointer" key={post.id}>
                                <Link href={`/lost/${post.id}`}>
                                    <div className="h-[200px] rounded-md flex justify-center relative">
                                        {
                                            post.thumbnail ? <PostPhoto src={lostPhotoSrc(post.id, post.thumbnail)} fill sizes="250px" alt={`${post.title} 사진`} className="rounded-t-lg object-cover" /> :  <div className="flex justify-center items-center font-bold">NO IMAGE</div>
                                        }
                                    </div>
                                </Link>
                                <div className="p-2">
                                    <div className="my-2 text-sm [overflow-wrap:anywhere]">
                                        {post.title}
                                    </div>
                                    <div className="flex justify-between">
                                        <Badge>
                                            {formatDateToKorean(post.time)}
                                        </Badge>
                                        <Dialog>
                                            <DialogTrigger asChild>
                                                <Button className="text-xs" onClick={(event) => {
                                                    event.stopPropagation();
                                                    setTarget(post.missingAnimalStatus === "FOUND" ? "SEARCHING" : "FOUND");
                                                }}>상태 변경</Button>
                                            </DialogTrigger>
                                            <DialogContent className="sm:max-w-[425px]">
                                                <DialogHeader>
                                                <DialogTitle>상태 변경</DialogTitle>
                                                </DialogHeader>
                                                <DialogDescription className="font-medium leading-none text-foreground">
                                                {target === "FOUND" ? "완료 상태로 변경하시겠습니까?" : "실종 상태로 변경하시겠습니까?"}
                                                </DialogDescription>
                                                <DialogClose asChild>
                                                <Button type="button" className="justify-self-end" onClick={() => onSubmit(post, target)}>변경</Button>
                                                </DialogClose>
                                            </DialogContent>
                                        </Dialog>
                                    </div>
                                </div>
                            </Card>
                    )
                })
            }
        </div>
    )
}