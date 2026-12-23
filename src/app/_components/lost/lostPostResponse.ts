export type WriteProblem = { message: string; uncertain: boolean };

// Only use known status/code values. Server messages may include submitted data.
export function writeProblem(status: number | undefined, data: unknown): WriteProblem | null {
  const body = data && typeof data === "object" ? data : {};
  if (status === 200 && "success" in body && body.success === true) return null;
  const code = "code" in body ? body.code : undefined;
  const rejected = (message: string) => ({ message, uncertain: false });
  switch (status) {
    case 400:
    case 422:
      if (code === "INVALID_POST_INPUT") return rejected("제목, 장소, 상세 설명의 빈칸과 글자 수, 첨부한 사진을 확인해 주세요.");
      if (code === "NOT_ALLOWED_FILE_TYPE") return rejected("사진 형식을 확인하고 다른 사진으로 시도해 주세요.");
      if (code === "NOT_FOUND_BREED" || code === "MISMATCHED_BREED") {
        return rejected("동물 종에 맞는 품종을 다시 선택해 주세요.");
      }
      return rejected("입력한 내용과 형식을 확인한 뒤 다시 시도해 주세요.");
    case 401:
      return rejected("로그인이 필요해요. 새 탭에서 로그인한 뒤 이 화면에서 다시 시도해 주세요.");
    case 403:
      return rejected("글을 저장할 권한이 없어요. 로그인한 계정을 확인해 주세요.");
    case 413:
      return rejected("전송 용량이 너무 커요. 사진 크기나 장수를 줄여 주세요.");
    case 429:
      return rejected("요청이 많아요. 잠시 후 다시 시도해 주세요.");
    default:
      return {
        uncertain: true,
        message: !status || status === 408
          ? "연결이 끊겼거나 응답이 늦어 저장 결과를 확인하지 못했어요."
          : "서버 응답으로 저장 결과를 확인하지 못했어요.",
      };
  }
}
