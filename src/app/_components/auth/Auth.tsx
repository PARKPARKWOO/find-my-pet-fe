"use client"

import Image from "next/image";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import image from '@/static/image/banner.jpg'
import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";
import useIsLoginStore from "@/store/loginStore";
import { Spinner } from "@/components/ui/spinner";


const Auth = () => {
  const router = useRouter()
  const resolved = useIsLoginStore((state) => state.resolved)

  useEffect(() => {
    // The root session component also probes /user/me for this full-document callback.
    if (resolved) router.replace("/");
  }, [router, resolved]);

  return (
  <div className="flex flex-col  w-full items-center gap-6">
    <div className="w-full flex justify-center">
      <div className="sm:w-[60%] w-[90%] h-[250px] rounded-md border flex">
        <div className="flex justify-center items-center relative w-full h-full ">
          <Image src={image} fill className="object-contain" sizes="(min-width: 640px) 30vw, 45vw" alt="파인드마이펫" placeholder="blur" />
        </div>
        <div className="w-full h-full md:p-6 p-3 flex flex-col justify-center items-end md:gap-6 gap-3 break-keep">
          <p className="font-bold md:text-xl lg:text-2xl text-sm">
            반려견 실종 시
            <br />
            소중한 골든타임에 필요한
            <br />
            가이드를 제공합니다.
          </p>
          <div className="w-full flex justify-end">
            <Button variant="outline">
              가이드
              <ChevronRight size="18" />
            </Button>
          </div>
        </div>
      </div>
    </div>
    <div className="w-full h-[500px] flex justify-center items-center font-bold">
      <Spinner/>
    </div>
  </div>
  )
}

export default Auth
