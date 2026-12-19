import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Layers, Package, Play, type LucideIcon } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { usePlatformSettingsStore } from '../../stores/usePlatformSettingsStore';
import { PLATFORM_VIDEOS, type PlatformVideoKey } from '../../utils/platformVideos';
import { CloseIconButton } from './CloseIconButton';

const ICONS: Record<'play' | 'package' | 'layers', LucideIcon> = {
    play: Play,
    package: Package,
    layers: Layers,
};

function stopVideo(el: HTMLVideoElement | null) {
    if (!el) return;
    el.pause();
    el.removeAttribute('src');
    el.load();
}

export const PlatformVideoHelp: React.FC<{ videoKey: PlatformVideoKey }> = ({ videoKey }) => {
    const { language } = useLanguage();
    const isAr = language === 'ar';
    const enabled = usePlatformSettingsStore((s) => s.isHelpVideosEnabled);
    const settingsLoading = usePlatformSettingsStore((s) => s.isLoading);
    const video = PLATFORM_VIDEOS[videoKey];
    const caption = isAr ? video.captionAr : video.captionEn;
    const [open, setOpen] = useState(false);
    const [failed, setFailed] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const closingRef = useRef(false);

    const close = () => {
        closingRef.current = true;
        stopVideo(videoRef.current);
        setOpen(false);
        setFailed(false);
    };

    useEffect(() => {
        if (enabled || !open) return;
        close();
    }, [enabled, open]);

    useEffect(() => {
        if (!open) return;
        closingRef.current = false;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus();

        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close();
        };
        window.addEventListener('keydown', onKey);

        const el = videoRef.current;
        const tryPlay = () => {
            void el?.play().catch(() => {});
        };
        if (el && el.readyState >= 2) tryPlay();
        else el?.addEventListener('loadeddata', tryPlay, { once: true });

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', onKey);
            el?.removeEventListener('loadeddata', tryPlay);
            stopVideo(el);
        };
        // close is stable enough for the open lifecycle; re-binding on every render would restart playback
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const Icon = ICONS[video.icon];

    if (settingsLoading || !enabled) return null;

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={caption}
                className="flex flex-col items-center gap-1.5 shrink-0 max-w-[9.5rem] bg-transparent border-0 p-0 cursor-pointer text-center"
            >
                <span className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-2xl bg-gold-500/10 border border-gold-500/30 text-gold-500 flex items-center justify-center shadow-lg shadow-gold-500/5 hover:bg-gold-500/20 transition-colors">
                    <Icon size={20} aria-hidden />
                </span>
                <span className="text-[11px] leading-snug text-white/50">{caption}</span>
            </button>

            {open &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[220] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md"
                        onClick={close}
                        role="presentation"
                    >
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label={caption}
                            className="relative w-full max-w-3xl"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <div className="absolute -top-12 end-0 z-10">
                                <CloseIconButton
                                    ref={closeRef}
                                    size="lg"
                                    onClick={close}
                                    aria-label={isAr ? 'إغلاق' : 'Close'}
                                />
                            </div>
                            <div className="w-full aspect-video bg-black rounded-2xl border border-gold-500/20 overflow-hidden shadow-2xl">
                                {failed ? (
                                    <p className="h-full flex items-center justify-center text-center text-sm text-white/60 px-6">
                                        {isAr
                                            ? 'تعذر تشغيل الفيديو. أعد المحاولة لاحقاً.'
                                            : 'The video could not be played. Try again later.'}
                                    </p>
                                ) : (
                                    <video
                                        ref={videoRef}
                                        className="w-full h-full bg-black"
                                        src={video.src}
                                        controls
                                        playsInline
                                        preload="metadata"
                                        controlsList="nodownload"
                                        disablePictureInPicture
                                        onContextMenu={(event) => event.preventDefault()}
                                        onError={() => {
                                            if (closingRef.current) return;
                                            stopVideo(videoRef.current);
                                            setFailed(true);
                                        }}
                                    />
                                )}
                            </div>
                        </div>
                    </div>,
                    document.body,
                )}
        </>
    );
};
