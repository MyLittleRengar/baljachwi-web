let loading: Promise<any> | null = null;

/** 카카오 지도 SDK를 한 번만 불러옴 */
export function loadKakao(): Promise<any> {
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
        const w = window as any;
        if (w.kakao?.maps?.load) {
            w.kakao.maps.load(() => resolve(w.kakao));
            return;
        }
        const script = document.createElement("script");
        script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${process.env.NEXT_PUBLIC_KAKAO_JS_KEY}&autoload=false`;
        script.async = true;
        script.onload = () => w.kakao.maps.load(() => resolve(w.kakao));
        script.onerror = () => {
            loading = null;
            reject(new Error("카카오 지도를 불러오지 못했어요. JavaScript 키와 SDK 도메인 등록을 확인해 주세요."));
        };
        document.head.appendChild(script);
    });
    return loading;
}