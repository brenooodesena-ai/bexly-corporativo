import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Upload, Check, Sparkles, ImagePlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

import avatar1 from '../assets/avatars/avatar-1.jpg';
import avatar2 from '../assets/avatars/avatar-2.jpg';
import avatar3 from '../assets/avatars/avatar-3.jpg';
import avatar4 from '../assets/avatars/avatar-4.jpg';
import avatar5 from '../assets/avatars/avatar-5.jpg';
import avatar6 from '../assets/avatars/avatar-6.jpg';
import avatar7 from '../assets/avatars/avatar-7.jpg';
import avatar8 from '../assets/avatars/avatar-8.jpg';

export const BEXLY_AVATARS = [
    { id: 'av1', label: 'Cacheada', src: avatar1 },
    { id: 'av2', label: 'Jovem', src: avatar2 },
    { id: 'av3', label: 'Barba & Careca', src: avatar3 },
    { id: 'av4', label: 'Óculos', src: avatar4 },
    { id: 'av5', label: 'Ondulado', src: avatar5 },
    { id: 'av6', label: 'Barba Estilo', src: avatar6 },
    { id: 'av7', label: 'Careca', src: avatar7 },
    { id: 'av8', label: 'Crespo', src: avatar8 },
];

interface AvatarPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({ isOpen, onClose }) => {
    const { user, dbUser, isAdmin, updateAvatar } = useAuth();
    const currentAvatar = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
    const displayName =
        user?.user_metadata?.full_name ||
        dbUser?.name ||
        (isAdmin ? 'Breno Silva' : user?.email?.split('@')[0] || 'Usuário');

    const [selectedAvatar, setSelectedAvatar] = useState<string>(currentAvatar);
    const [isSaving, setIsSaving] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen) {
            setSelectedAvatar(currentAvatar);
            setUploadError(null);
        }
    }, [isOpen, currentAvatar]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isSaving) onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, isSaving, onClose]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            setUploadError('Selecione uma imagem válida nos formatos PNG, JPG ou WEBP.');
            return;
        }

        if (file.size > 8 * 1024 * 1024) {
            setUploadError('A imagem deve ter no máximo 8MB.');
            return;
        }

        setUploadError(null);
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result as string;
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const size = 380;
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    const minDim = Math.min(img.width, img.height);
                    const sx = (img.width - minDim) / 2;
                    const sy = (img.height - minDim) / 2;
                    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
                    setSelectedAvatar(canvas.toDataURL('image/jpeg', 0.88));
                } else {
                    setSelectedAvatar(result);
                }
            };
            img.src = result;
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    const handleSave = async () => {
        if (!selectedAvatar || isSaving) return;
        setIsSaving(true);
        await updateAvatar(selectedAvatar);
        setIsSaving(false);
        onClose();
    };

    const isOfficialPreset = BEXLY_AVATARS.some(av => av.src === selectedAvatar);
    const initials =
        displayName
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((p: string) => p[0]?.toUpperCase())
            .join('') || 'U';

    if (typeof document === 'undefined') return null;

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget && !isSaving) onClose();
                    }}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(2, 6, 18, 0.78)',
                        backdropFilter: 'blur(14px)',
                        WebkitBackdropFilter: 'blur(14px)',
                        zIndex: 9999,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px',
                        fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
                    }}
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 14 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 14 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        style={{
                            width: '100%',
                            maxWidth: '520px',
                            borderRadius: '26px',
                            backgroundColor: '#090d18',
                            backgroundImage:
                                'radial-gradient(ellipse 80% 35% at 50% 0%, rgba(59, 130, 246, 0.22) 0%, rgba(37, 99, 235, 0.06) 55%, transparent 100%)',
                            border: '1px solid rgba(147, 197, 253, 0.18)',
                            boxShadow:
                                '0 32px 80px -16px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
                            color: '#ffffff',
                            overflow: 'hidden',
                            boxSizing: 'border-box'
                        }}
                    >
                        {/* Header */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: '16px',
                                padding: '24px 26px 20px 26px',
                                borderBottom: '1px solid rgba(255, 255, 255, 0.07)'
                            }}
                        >
                            <div>
                                <h2
                                    style={{
                                        fontSize: '1.18rem',
                                        fontWeight: 600,
                                        margin: 0,
                                        letterSpacing: '-0.02em',
                                        color: '#ffffff'
                                    }}
                                >
                                    Foto de Perfil
                                </h2>
                                <p
                                    style={{
                                        fontSize: '0.82rem',
                                        color: 'rgba(203, 213, 225, 0.65)',
                                        margin: '4px 0 0 0',
                                        lineHeight: 1.4
                                    }}
                                >
                                    Escolha um avatar 3D oficial da Bexly ou envie uma foto sua.
                                </p>
                            </div>

                            <button
                                type="button"
                                data-no-glass="true"
                                onClick={onClose}
                                disabled={isSaving}
                                aria-label="Fechar"
                                style={{
                                    width: '34px',
                                    height: '34px',
                                    borderRadius: '50%',
                                    background: 'rgba(255, 255, 255, 0.06)',
                                    border: '1px solid rgba(255, 255, 255, 0.10)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'rgba(255, 255, 255, 0.72)',
                                    cursor: 'pointer',
                                    flexShrink: 0,
                                    transition: 'background 0.18s ease, color 0.18s ease'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.14)';
                                    e.currentTarget.style.color = '#ffffff';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                                    e.currentTarget.style.color = 'rgba(255, 255, 255, 0.72)';
                                }}
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* Body */}
                        <div style={{ padding: '22px 26px 24px 26px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            {/* Selected Preview Card */}
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '16px',
                                    padding: '16px 18px',
                                    borderRadius: '18px',
                                    background: 'rgba(255, 255, 255, 0.035)',
                                    border: '1px solid rgba(255, 255, 255, 0.08)'
                                }}
                            >
                                <div style={{ position: 'relative', flexShrink: 0 }}>
                                    {selectedAvatar ? (
                                        <img
                                            src={selectedAvatar}
                                            alt="Pré-visualização do perfil"
                                            style={{
                                                width: '68px',
                                                height: '68px',
                                                borderRadius: '50%',
                                                objectFit: 'cover',
                                                border: '2.5px solid #3b82f6',
                                                boxShadow: '0 0 22px rgba(59, 130, 246, 0.4)',
                                                display: 'block'
                                            }}
                                        />
                                    ) : (
                                        <div
                                            style={{
                                                width: '68px',
                                                height: '68px',
                                                borderRadius: '50%',
                                                background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '1.35rem',
                                                fontWeight: 700,
                                                color: '#ffffff'
                                            }}
                                        >
                                            {initials}
                                        </div>
                                    )}
                                    <div
                                        style={{
                                            position: 'absolute',
                                            right: '-2px',
                                            bottom: '-2px',
                                            width: '22px',
                                            height: '22px',
                                            borderRadius: '50%',
                                            background: '#2563eb',
                                            border: '2px solid #090d18',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                        }}
                                    >
                                        <Check size={11} strokeWidth={3} color="#ffffff" />
                                    </div>
                                </div>

                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontSize: '0.92rem', fontWeight: 600, color: '#ffffff' }}>
                                        {displayName}
                                    </div>
                                    <div
                                        style={{
                                            fontSize: '0.76rem',
                                            color: 'rgba(147, 197, 253, 0.85)',
                                            marginTop: '3px'
                                        }}
                                    >
                                        {selectedAvatar
                                            ? isOfficialPreset
                                                ? 'Avatar 3D Bexly selecionado'
                                                : 'Foto personalizada carregada'
                                            : 'Selecione uma opção abaixo'}
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    data-no-glass="true"
                                    onClick={() => fileInputRef.current?.click()}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '7px',
                                        padding: '9px 15px',
                                        background: 'rgba(255, 255, 255, 0.08)',
                                        border: '1px solid rgba(255, 255, 255, 0.14)',
                                        borderRadius: '12px',
                                        color: '#ffffff',
                                        fontSize: '0.8rem',
                                        fontWeight: 500,
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                        flexShrink: 0,
                                        transition: 'background 0.18s ease, border-color 0.18s ease'
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.14)';
                                        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.24)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                                        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.14)';
                                    }}
                                >
                                    <Upload size={14} />
                                    <span>Enviar foto</span>
                                </button>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    onChange={handleFileChange}
                                />
                            </div>

                            {uploadError && (
                                <div
                                    style={{
                                        padding: '10px 14px',
                                        background: 'rgba(239, 68, 68, 0.12)',
                                        border: '1px solid rgba(239, 68, 68, 0.3)',
                                        borderRadius: '12px',
                                        color: '#fca5a5',
                                        fontSize: '0.8rem'
                                    }}
                                >
                                    {uploadError}
                                </div>
                            )}

                            {/* Avatars Section */}
                            <div>
                                <div
                                    style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 600,
                                        letterSpacing: '0.08em',
                                        textTransform: 'uppercase',
                                        color: 'rgba(148, 163, 184, 0.85)',
                                        marginBottom: '12px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                    }}
                                >
                                    <Sparkles size={13} color="#60a5fa" />
                                    <span>Avatares Oficiais Bexly</span>
                                </div>

                                <div
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                                        gap: '14px'
                                    }}
                                >
                                    {BEXLY_AVATARS.map((av) => {
                                        const isSelected = selectedAvatar === av.src;
                                        return (
                                            <motion.button
                                                key={av.id}
                                                type="button"
                                                data-no-glass="true"
                                                whileHover={{ scale: 1.06 }}
                                                whileTap={{ scale: 0.95 }}
                                                onClick={() => setSelectedAvatar(av.src)}
                                                title={av.label}
                                                style={{
                                                    position: 'relative',
                                                    width: '100%',
                                                    aspectRatio: '1 / 1',
                                                    borderRadius: '50%',
                                                    padding: 0,
                                                    border: isSelected
                                                        ? '2.5px solid #3b82f6'
                                                        : '1.5px solid rgba(255, 255, 255, 0.12)',
                                                    background: '#0f172a',
                                                    cursor: 'pointer',
                                                    overflow: 'visible',
                                                    boxShadow: isSelected
                                                        ? '0 0 20px rgba(59, 130, 246, 0.55)'
                                                        : '0 6px 14px rgba(0, 0, 0, 0.35)',
                                                    transition: 'border-color 0.18s ease, box-shadow 0.18s ease'
                                                }}
                                            >
                                                <img
                                                    src={av.src}
                                                    alt={av.label}
                                                    style={{
                                                        width: '100%',
                                                        height: '100%',
                                                        borderRadius: '50%',
                                                        objectFit: 'cover',
                                                        display: 'block'
                                                    }}
                                                />
                                                {isSelected && (
                                                    <div
                                                        style={{
                                                            position: 'absolute',
                                                            right: '-2px',
                                                            bottom: '-2px',
                                                            width: '22px',
                                                            height: '22px',
                                                            borderRadius: '50%',
                                                            background: '#2563eb',
                                                            border: '2px solid #090d18',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.5)'
                                                        }}
                                                    >
                                                        <Check size={11} color="#ffffff" strokeWidth={3} />
                                                    </div>
                                                )}
                                            </motion.button>
                                        );
                                    })}

                                    {/* Upload From Device Tile */}
                                    <motion.button
                                        type="button"
                                        data-no-glass="true"
                                        whileHover={{ scale: 1.06 }}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={() => fileInputRef.current?.click()}
                                        style={{
                                            width: '100%',
                                            aspectRatio: '1 / 1',
                                            borderRadius: '50%',
                                            border: '1.5px dashed rgba(147, 197, 253, 0.35)',
                                            background: 'rgba(59, 130, 246, 0.08)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color: '#93c5fd',
                                            cursor: 'pointer',
                                            gap: '3px',
                                            padding: 0,
                                            transition: 'background 0.18s ease, border-color 0.18s ease, color 0.18s ease'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.background = 'rgba(59, 130, 246, 0.16)';
                                            e.currentTarget.style.borderColor = '#60a5fa';
                                            e.currentTarget.style.color = '#ffffff';
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.background = 'rgba(59, 130, 246, 0.08)';
                                            e.currentTarget.style.borderColor = 'rgba(147, 197, 253, 0.35)';
                                            e.currentTarget.style.color = '#93c5fd';
                                        }}
                                    >
                                        <ImagePlus size={18} />
                                        <span style={{ fontSize: '0.62rem', fontWeight: 600 }}>Galeria</span>
                                    </motion.button>
                                </div>
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-end',
                                gap: '10px',
                                padding: '16px 26px 22px 26px',
                                borderTop: '1px solid rgba(255, 255, 255, 0.07)',
                                background: 'rgba(255, 255, 255, 0.015)'
                            }}
                        >
                            <button
                                type="button"
                                data-no-glass="true"
                                onClick={onClose}
                                disabled={isSaving}
                                style={{
                                    padding: '10px 18px',
                                    background: 'rgba(255, 255, 255, 0.06)',
                                    border: '1px solid rgba(255, 255, 255, 0.10)',
                                    borderRadius: '12px',
                                    color: 'rgba(226, 232, 240, 0.9)',
                                    fontSize: '0.84rem',
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                    transition: 'background 0.18s ease'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                                }}
                            >
                                Cancelar
                            </button>

                            <button
                                type="button"
                                data-no-glass="true"
                                onClick={handleSave}
                                disabled={isSaving || !selectedAvatar}
                                style={{
                                    padding: '10px 22px',
                                    background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                                    border: '1px solid rgba(147, 197, 253, 0.45)',
                                    borderRadius: '12px',
                                    color: '#ffffff',
                                    fontSize: '0.84rem',
                                    fontWeight: 600,
                                    cursor: isSaving || !selectedAvatar ? 'not-allowed' : 'pointer',
                                    opacity: !selectedAvatar ? 0.5 : 1,
                                    boxShadow: '0 8px 22px -6px rgba(37, 99, 235, 0.65)',
                                    transition: 'filter 0.18s ease, transform 0.15s ease'
                                }}
                                onMouseEnter={(e) => {
                                    if (!isSaving && selectedAvatar) e.currentTarget.style.filter = 'brightness(1.08)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.filter = 'none';
                                }}
                            >
                                {isSaving ? 'Salvando...' : 'Salvar Foto'}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
};
