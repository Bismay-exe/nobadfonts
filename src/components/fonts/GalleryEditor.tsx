import { Trash2, MoveLeft, MoveRight, ImageIcon, Link as LinkIcon, Check, X, Save, Pencil, GripVertical } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Toast } from '@capacitor/toast';
import { SmoothInput } from '../ui/skiper-ui/SmoothCarpetInput';

interface GalleryItem {
    id: string;
    url: string;
    size: number;
    file?: File;
    type: 'url' | 'file';
}

interface GalleryEditorProps {
    font: any;
    user: any;
    initialImages: string[];
    initialSizes: number[];
    onClose: () => void;
    onSaveSuccess: () => void;
}

export default function GalleryEditor({ font, user, initialImages, initialSizes, onClose, onSaveSuccess }: GalleryEditorProps) {
    const [galleryState, setGalleryState] = useState<GalleryItem[]>(
        initialImages.map((url, idx) => ({
            id: `existing-${idx}`,
            url,
            size: initialSizes[idx] || 0,
            type: 'url'
        }))
    );
    const [showUrlInput, setShowUrlInput] = useState(false);
    const [urlInput, setUrlInput] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editUrl, setEditUrl] = useState('');
    const [draggedId, setDraggedId] = useState<string | null>(null);
    const dragSessionRef = useRef<{
        id: string;
        startX: number;
        startY: number;
        active: boolean;
    } | null>(null);

    // Only links hosted outside our storage can be edited.
    const isExternalLink = (item: GalleryItem) =>
        item.type === 'url' && !item.url.includes('/storage/v1/object/public/fonts/');

    const handleApplyEdit = () => {
        const next = editUrl.trim();
        const current = galleryState.find(item => item.id === editingId);
        if (current && next !== current.url) {
            if (!/^https?:\/\/\S+$/i.test(next)) {
                Toast.show({ text: 'Enter a full http(s) image link.', duration: 'short' });
                return;
            }
            setGalleryState(prev => prev.map(item => item.id === editingId ? { ...item, url: next, size: 0 } : item));
        }
        setEditingId(null);
    };

    useEffect(() => {
        const handlePointerMove = (e: PointerEvent) => {
            const session = dragSessionRef.current;
            if (!session) return;

            if (!session.active) {
                const distance = Math.hypot(e.clientX - session.startX, e.clientY - session.startY);
                if (distance < 5) return;
                session.active = true;
                setDraggedId(session.id);
            }

            const elements = document.elementsFromPoint(e.clientX, e.clientY);
            const targetCard = elements
                .map(el => el.closest('[data-gallery-id]'))
                .find((el): el is HTMLElement => el !== null);
            const targetId = targetCard?.getAttribute('data-gallery-id');

            if (!targetId || targetId === session.id) return;

            setGalleryState(prev => {
                const fromIndex = prev.findIndex(item => item.id === session.id);
                const toIndex = prev.findIndex(item => item.id === targetId);
                if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return prev;

                const next = [...prev];
                const [moved] = next.splice(fromIndex, 1);
                next.splice(toIndex, 0, moved);
                return next;
            });
        };

        const endDrag = () => {
            if (!dragSessionRef.current) return;
            dragSessionRef.current = null;
            setDraggedId(null);
        };

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', endDrag);
        window.addEventListener('pointercancel', endDrag);
        return () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', endDrag);
            window.removeEventListener('pointercancel', endDrag);
        };
    }, []);

    const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>, itemId: string) => {
        if (editingId === itemId) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        const target = e.target as HTMLElement;
        const fromHandle = Boolean(target.closest('[data-drag-handle]'));

        // On touch devices, require the dedicated handle so page scrolling still works.
        if (e.pointerType === 'touch' && !fromHandle) return;

        if (!fromHandle && target.closest('button, input, a, label')) return;

        if (fromHandle) {
            e.preventDefault();
        }

        dragSessionRef.current = {
            id: itemId,
            startX: e.clientX,
            startY: e.clientY,
            active: false,
        };
    };

    const handleRemoveGalleryItem = (index: number) => {
        setGalleryState(prev => prev.filter((_, i) => i !== index));
    };

    const handleMoveGalleryItem = (index: number, direction: 'left' | 'right') => {
        setGalleryState(prev => {
            const temp = [...prev];
            const targetIndex = direction === 'left' ? index - 1 : index + 1;
            if (targetIndex < 0 || targetIndex >= temp.length) return prev;
            [temp[index], temp[targetIndex]] = [temp[targetIndex], temp[index]];
            return temp;
        });
    };

    const handleAddGalleryFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.length) return;
        const newFiles = Array.from(e.target.files);
        setGalleryState(prev => [
            ...prev,
            ...newFiles.map(file => ({
                id: `new-${Date.now()}-${Math.random()}`,
                url: URL.createObjectURL(file),
                size: file.size,
                file,
                type: 'file' as const
            }))
        ]);
        e.target.value = '';
    };

    const handleAddGalleryUrl = () => {
        if (!urlInput.trim()) return;
        setGalleryState(prev => [
            ...prev,
            {
                id: `new-url-${Date.now()}`,
                url: urlInput.trim(),
                size: 0,
                type: 'url' as const
            }
        ]);
        setUrlInput('');
        setShowUrlInput(false);
    };

    const handleSaveGallery = async () => {
        if (!font || !user) return;
        if (editingId) {
            await Toast.show({ text: 'Apply or cancel the link you are editing first.', duration: 'short' });
            return;
        }
        if (!confirm('Save changes to gallery?')) return;

        setIsSaving(true);
        try {
            const finalUrls: string[] = [];
            const finalSizes: number[] = [];

            for (const item of galleryState) {
                if (item.type === 'file' && item.file) {
                    const filePath = `${font.uploaded_by}/${font.slug}/gallery/${Date.now()}-${item.file.name}`;
                    const { error: uploadError } = await supabase.storage
                        .from('fonts')
                        .upload(filePath, item.file, { upsert: true });

                    if (uploadError) throw uploadError;

                    const { data: { publicUrl } } = supabase.storage
                        .from('fonts')
                        .getPublicUrl(filePath);

                    finalUrls.push(publicUrl);
                    finalSizes.push(item.size);
                } else {
                    finalUrls.push(item.url);
                    finalSizes.push(item.size);
                }
            }

            const previewImageUrl = finalUrls.length > 0 ? finalUrls[0] : null;
            const fileSizeImagePreview = finalSizes.length > 0 ? finalSizes[0] : null;

            const { error: updateError } = await supabase
                .from('fonts')
                .update({
                    gallery_images: finalUrls,
                    gallery_image_sizes: finalSizes,
                    preview_image_url: previewImageUrl,
                    file_size_image_preview: fileSizeImagePreview
                })
                .eq('id', font.id);

            if (updateError) throw updateError;

            const originalImages = font.gallery_images || [];
            const deletedImages = originalImages.filter((url: string) => !finalUrls.includes(url));

            if (deletedImages.length > 0) {
                const getPathFromUrl = (url: string) => {
                    try {
                        const urlObj = new URL(url);
                        const pathParts = urlObj.pathname.split('/public/fonts/');
                        if (pathParts.length > 1) return decodeURIComponent(pathParts[1]);
                        return null;
                    } catch { return null; }
                };

                const pathsToDelete = deletedImages.map(getPathFromUrl).filter((p: string | null): p is string => p !== null);
                if (pathsToDelete.length > 0) {
                    await supabase.storage.from('fonts').remove(pathsToDelete);
                }
            }

            await Toast.show({ text: 'Gallery updated successfully!', duration: 'short' });
            onSaveSuccess();
        } catch (err: any) {
            console.error('Error saving gallery:', err);
            await Toast.show({ text: 'Failed to save gallery: ' + err.message, duration: 'long' });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="bg-card-background border-t border-foreground/10 p-6">
            <div className="flex justify-between items-center mb-6">
                <h3 className="font-bold text-xl text-foreground">Edit Gallery Images</h3>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-bold text-muted hover:text-foreground"
                        disabled={isSaving}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSaveGallery}
                        disabled={isSaving}
                        className="flex items-center gap-2 px-6 py-2 bg-accent text-background rounded-full font-bold text-sm hover:scale-105 transition-transform disabled:opacity-50"
                    >
                        {isSaving ? 'Saving...' : <><Save size={16} /> Save Changes</>}
                    </button>
                </div>
            </div>

            <div className={`grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-6 ${draggedId ? 'select-none' : ''}`}>
                {galleryState.map((item, index) => {
                    const isDragging = draggedId === item.id;
                    return (
                        <div
                            key={item.id}
                            data-gallery-id={item.id}
                            onPointerDown={(e) => handleCardPointerDown(e, item.id)}
                            className={`relative group aspect-square bg-black rounded-xl border overflow-hidden transition-transform duration-150 ${isDragging
                                ? 'border-accent ring-2 ring-accent scale-[0.97] opacity-75 z-10 cursor-grabbing shadow-lg'
                                : 'border-white/10 cursor-grab'
                                }`}
                        >
                            <img
                                src={item.url}
                                alt={`Gallery specimen preview ${index + 1}`}
                                draggable={false}
                                className="w-full h-full object-cover pointer-events-none select-none"
                            />

                            {index === 0 && (
                                <span className="absolute top-2 left-2 z-10 bg-accent text-background text-[10px] font-bold px-2 py-0.5 rounded-full pointer-events-none">
                                    PREVIEW
                                </span>
                            )}

                            <div
                                data-drag-handle
                                title="Drag to reorder"
                                aria-label={`Drag to reorder image ${index + 1}`}
                                className="absolute top-2 right-2 z-10 p-1 rounded-lg bg-background/80 text-foreground/80 border border-foreground/10 touch-none cursor-grab active:cursor-grabbing opacity-80 sm:opacity-60 group-hover:opacity-100 transition-opacity"
                            >
                                <GripVertical size={14} />
                            </div>

                            <div
                                className={`absolute inset-0 bg-background/80 transition-opacity flex flex-col items-center justify-center gap-2 ${draggedId
                                    ? 'opacity-0 pointer-events-none'
                                    : 'opacity-0 group-hover:opacity-100'
                                    }`}
                            >
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleMoveGalleryItem(index, 'left')}
                                        disabled={index === 0}
                                        aria-label="Move image left"
                                        className="p-1.5 bg-muted text-foreground rounded-full hover:opacity-80 disabled:opacity-50"
                                    >
                                        <MoveLeft size={14} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleMoveGalleryItem(index, 'right')}
                                        disabled={index === galleryState.length - 1}
                                        aria-label="Move image right"
                                        className="p-1.5 bg-muted text-foreground rounded-full hover:opacity-80 disabled:opacity-50"
                                    >
                                        <MoveRight size={14} />
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveGalleryItem(index)}
                                    aria-label="Remove image"
                                    className="p-1.5 bg-warning/20 text-warning border border-warning/50 rounded-full hover:bg-warning hover:text-background mt-1 transition-all"
                                >
                                    <Trash2 size={14} />
                                </button>
                                {isExternalLink(item) && (
                                    <button
                                        type="button"
                                        onClick={() => { setEditingId(item.id); setEditUrl(item.url); }}
                                        className="flex items-center gap-1 px-2 py-1 text-[10px] font-bold bg-muted text-foreground rounded-full hover:opacity-80"
                                    >
                                        <Pencil size={10} /> Edit link
                                    </button>
                                )}
                            </div>

                            {editingId === item.id && (
                                <div className="absolute inset-0 z-20 bg-background flex flex-col justify-center gap-2 p-2">
                                    <SmoothInput
                                        type="url"
                                        value={editUrl}
                                        onChange={e => setEditUrl(e.target.value)}
                                        onKeyDown={e => {
                                            if (e.key === 'Enter') handleApplyEdit();
                                            if (e.key === 'Escape') setEditingId(null);
                                        }}
                                        aria-label="Image link"
                                        className="w-full bg-background border border-foreground/20 rounded-lg px-2 py-1 text-xs text-foreground focus:outline-none focus:border-accent"
                                        autoFocus
                                    />
                                    <div className="flex justify-center gap-2">
                                        <button type="button" onClick={handleApplyEdit} aria-label="Apply link" className="bg-accent text-background p-1.5 rounded-lg">
                                            <Check size={12} />
                                        </button>
                                        <button type="button" onClick={() => setEditingId(null)} aria-label="Cancel link edit" className="bg-muted text-foreground p-1.5 rounded-lg">
                                            <X size={12} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}

                <div className="aspect-square flex flex-col gap-2">
                    <label className="flex-1 flex flex-col items-center justify-center border border-dashed border-zinc-700 rounded-xl hover:border-white/50 hover:bg-white/5 cursor-pointer transition-colors duration-300 ease-in-out bg-black/20">
                        <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleAddGalleryFile}
                            className="hidden"
                        />
                        <ImageIcon className="text-zinc-500 mb-1" />
                        <span className="text-xs font-bold text-zinc-500">Upload Files</span>
                    </label>

                    {showUrlInput ? (
                        <div className="flex gap-1 h-8">
                            <SmoothInput
                                type="url"
                                value={urlInput}
                                onChange={e => setUrlInput(e.target.value)}
                                placeholder="https://..."
                                wrapperClassName="flex-1 min-w-0"
                                className="w-full bg-background/50 border border-foreground/20 rounded-lg px-2 text-xs text-foreground focus:outline-none focus:border-accent"
                                autoFocus
                                onKeyDown={e => e.key === 'Enter' && handleAddGalleryUrl()}
                            />
                            <button type="button" onClick={handleAddGalleryUrl} className="bg-accent text-background px-2 rounded-lg hover:opacity-80">
                                <Check size={12} />
                            </button>
                            <button type="button" onClick={() => setShowUrlInput(false)} className="bg-muted text-foreground px-2 rounded-lg hover:opacity-80">
                                <X size={12} />
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setShowUrlInput(true)}
                            className="h-8 flex items-center justify-center gap-1 border border-dashed border-zinc-700 rounded-xl hover:border-white/50 hover:bg-white/5 transition-colors duration-300 ease-in-out bg-black/20 text-xs font-bold text-zinc-500"
                        >
                            <LinkIcon size={12} /> Add URL
                        </button>
                    )}
                </div>
            </div>
            <p className="text-xs text-zinc-500 italic text-center mt-4">
                Tip: Drag images to reorder (or use arrows). The first image will be used as the main preview card.
            </p>
        </div>
    );
}
