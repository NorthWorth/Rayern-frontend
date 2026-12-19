import { useEffect, useState } from 'react'

import { useAuth } from '../../context/authContext.jsx'
import api from '../../api/apiClient.js'
import Modal from '../ui/modal/modal.jsx'
import {
  emailVerificationDaysLeft,
} from '../../utils/emailVerification.js'
import { EMAIL_VERIFICATION_REQUIRED_EVENT } from '../../utils/sessionKeys.js'

// Reminder shown on app open while the account's email is unverified.
// Nothing is stored in the browser: the days left come from the account
// creation date the API sends with the profile. The API also sends the
// whole-day count, so every device shows the same number.
export default function EmailVerificationModal() {
  const { user } = useAuth()

  const [isDismissed, setIsDismissed] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [verificationRequired, setVerificationRequired] =
    useState(false)

  // A 403 from the API means the grace period is over even if this
  // device's copy of the profile is stale: lock the modal at once.
  useEffect(() => {
    const handleRequired = () => {
      setVerificationRequired(true)
    }

    window.addEventListener(
      EMAIL_VERIFICATION_REQUIRED_EVENT,
      handleRequired,
    )

    return () => {
      window.removeEventListener(
        EMAIL_VERIFICATION_REQUIRED_EVENT,
        handleRequired,
      )
    }
  }, [])

  if (!user || user.emailVerified === true) {
    return null
  }

  const serverDaysLeft = user.emailVerificationDaysLeft

  const daysLeft = Number.isInteger(serverDaysLeft)
    ? serverDaysLeft
    : emailVerificationDaysLeft(user.createdAt)

  const isLocked = verificationRequired || daysLeft === 0
  const open = isLocked || !isDismissed

  const handleVerify = async () => {
    if (isSending) {
      return
    }

    setIsSending(true)
    setNotice('')
    setError('')

    try {
      // The resend route already enforces the one-minute cooldown.
      await api.post('/auth/resend-verification', {
        email: user.email,
      })

      setNotice(
        `A new verification link is on its way to ${user.email}. Check your inbox.`,
      )
    } catch (resendError) {
      setError(
        resendError?.message ||
          'Unable to send a verification email right now. Please try again.',
      )
    } finally {
      setIsSending(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!isLocked) {
          setIsDismissed(true)
        }
      }}
      title={
        isLocked
          ? 'Verify your email to continue'
          : "You haven't verified your email"
      }
      footer={
        <>
          {isLocked ? null : (
            <button
              className="ghost-btn"
              type="button"
              onClick={() => setIsDismissed(true)}
            >
              Later
            </button>
          )}

          <button
            className="primary-btn"
            type="button"
            onClick={handleVerify}
            disabled={isSending}
          >
            {isSending
              ? 'Sending…'
              : isLocked
                ? 'Verify email'
                : 'Verify now'}
          </button>
        </>
      }
    >
      {isLocked ? (
        <p>
          Your 30-day verification period has ended. Verify your
          email to continue using Rayern.
        </p>
      ) : (
        <>
          <p>
            You can keep using Rayern for now. Verify your email to
            secure your account and ensure you receive important
            account updates.
          </p>

          {daysLeft !== null ? (
            <p>
              You have {daysLeft}{' '}
              {daysLeft === 1 ? 'day' : 'days'} left to verify your
              email. After that, verification will be required to
              continue using Rayern.
            </p>
          ) : null}
        </>
      )}

      {notice ? (
        <p role="status">{notice}</p>
      ) : null}

      {error ? (
        <p role="alert">{error}</p>
      ) : null}
    </Modal>
  )
}
