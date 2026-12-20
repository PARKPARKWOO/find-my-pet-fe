import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/app/_components/ui/pagination";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/app/_components/ui/button";
import { shelterPagePath } from "@/lib/pagination";

interface IProps {
  linkedPages?: boolean;
  currentPage: number;
  /** 백엔드 `PaginatedApiResponseDto.totalCount`. 0 이면 페이지네이션 자체를 렌더하지 않는다. */
  totalCount: number;
  /** 목록이 실제로 요청하는 numOfRows. 전역 ITEM_PER_PAGE(5) 와 다르므로 반드시 주입받는다. */
  pageSize: number;
  onPageChange: (page: number) => void;
}

/**
 * 유기동물 목록 페이지네이션.
 *
 * 예전에는 totalCount 를 받지 않아 **끝을 모른 채 항상 5개 번호를 무한 생성**했다.
 * 공고 종료분이 목록에서 빠지면 전체 건수가 크게 줄어 빈 페이지 노출이 잦아지므로,
 * LostPagination 과 같은 방식(총 페이지 수 계산 + 양끝 비활성)으로 맞춘다.
 */
export default function AbandonmentPagination({
  linkedPages = false,
  currentPage,
  totalCount,
  pageSize,
  onPageChange,
}: IProps) {
  const totalPages = pageSize > 0 ? Math.ceil(totalCount / pageSize) : 0;
  if (totalPages <= 0) return null;

  const blockStart = Math.floor((currentPage - 1) / 5) * 5;
  const pages = Array.from(
    { length: Math.max(0, Math.min(5, totalPages - blockStart)) },
    (_, i) => blockStart + i + 1,
  );

  const isFirst = currentPage <= 1;
  const isLast = currentPage >= totalPages;

  // Unfiltered OPEN pages are independent documents. Keep filters and the home feed
  // local to their existing controls, and avoid prefetching all neighbouring pages.
  if (linkedPages) {
    const linkClass = buttonVariants({ variant: "ghost", size: "icon" });
    return (
      <Pagination className="my-4">
        <PaginationContent className="flex-wrap justify-center">
          <PaginationItem>
            {isFirst ? (
              <PaginationPrevious size="icon" disabled />
            ) : (
              <Link href={shelterPagePath(currentPage - 1)} prefetch={false} scroll={false}
                className={linkClass} aria-label="이전 페이지" rel="prev">
                <ChevronLeft className="h-4 w-4" />
              </Link>
            )}
          </PaginationItem>
          {pages.map((number) => (
            <PaginationItem key={number}>
              <Link href={shelterPagePath(number)} prefetch={false} scroll={false}
                className={buttonVariants({ variant: number === currentPage ? "outline" : "ghost", size: "icon" })}
                aria-label={`${number}페이지`} aria-current={number === currentPage ? "page" : undefined}>
                {number}
              </Link>
            </PaginationItem>
          ))}
          <PaginationItem>
            {isLast ? (
              <PaginationNext size="icon" disabled />
            ) : (
              <Link href={shelterPagePath(currentPage + 1)} prefetch={false} scroll={false}
                className={linkClass} aria-label="다음 페이지" rel="next">
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    );
  }

  return (
    <Pagination className="my-4">
      <PaginationContent className="flex-wrap justify-center">
        <PaginationItem>
          <PaginationPrevious
            onClick={() => !isFirst && onPageChange(currentPage - 1)}
            disabled={isFirst}
            aria-disabled={isFirst}
            tabIndex={isFirst ? -1 : undefined}
            className={isFirst ? "pointer-events-none opacity-50" : undefined}
          />
        </PaginationItem>
        {pages.map((pageNumber) => (
          <PaginationItem key={pageNumber}>
            <PaginationLink
              isActive={pageNumber === currentPage}
              onClick={() => onPageChange(pageNumber)}
            >
              {pageNumber}
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext
            onClick={() => !isLast && onPageChange(currentPage + 1)}
            disabled={isLast}
            aria-disabled={isLast}
            tabIndex={isLast ? -1 : undefined}
            className={isLast ? "pointer-events-none opacity-50" : undefined}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
