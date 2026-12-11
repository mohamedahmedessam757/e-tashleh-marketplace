import React from 'react';
import { ContactVerifyModal } from './ContactVerifyModal';

interface EmailVerifyModalProps {
  email: string;
  language: 'ar' | 'en';
  onClose: () => void;
  onVerified?: () => void;
}

/** Email flavour of {@link ContactVerifyModal} (kept for existing call sites). */
export const EmailVerifyModal: React.FC<EmailVerifyModalProps> = ({
  email,
  language,
  onClose,
  onVerified,
}) => (
  <ContactVerifyModal
    kind="email"
    value={email}
    language={language}
    onClose={onClose}
    onVerified={onVerified}
  />
);
