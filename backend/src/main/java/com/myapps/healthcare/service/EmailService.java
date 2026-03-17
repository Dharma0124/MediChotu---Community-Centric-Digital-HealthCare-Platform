package com.myapps.healthcare.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.retry.annotation.Backoff;
import org.springframework.retry.annotation.Retryable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${medichotu.mail.from:noreply@medichotu.com}")
    private String fromAddress;

    /**
     * Escapes HTML special characters to prevent XSS in email templates.
     */
    private String escapeHtml(String input) {
        if (input == null) return "";
        return input.replace("&", "&amp;")
                     .replace("<", "&lt;")
                     .replace(">", "&gt;")
                     .replace("\"", "&quot;")
                     .replace("'", "&#39;");
    }

    /**
     * Send OTP email (kept for backward compatibility)
     */
    @Async
    public void sendOtpEmail(String toEmail, String otpCode) {
        String subject = "MediChotu - Your Verification Code";
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 30px; border: 1px solid #e2e8f0; border-radius: 12px;">
                <div style="text-align: center; margin-bottom: 20px;">
                    <h1 style="color: #f97316; margin: 0;">🤖 MediChotu</h1>
                    <p style="color: #64748b; font-size: 14px;">Health Care Management System</p>
                </div>
                <div style="background: #f8fafc; padding: 20px; border-radius: 8px; text-align: center;">
                    <p style="color: #334155; font-size: 16px; margin-bottom: 10px;">Your verification code is:</p>
                    <div style="font-size: 32px; font-weight: bold; color: #1e293b; letter-spacing: 8px; padding: 15px; background: #fff; border-radius: 8px; border: 2px dashed #f97316;">
                        %s
                    </div>
                    <p style="color: #94a3b8; font-size: 12px; margin-top: 15px;">This code expires in 5 minutes. Do not share it with anyone.</p>
                </div>
            </div>
        """.formatted(otpCode);

        sendHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send Doctor's Daily Schedule Email
     */
    @Async
    public void sendDoctorDailyScheduleEmail(String toEmail, String doctorName, String date, String appointmentTableHtml, int totalCount) {
        String safeDoctorName = escapeHtml(doctorName);
        String safeDate = escapeHtml(date);
        String subject = "📋 Dr. " + safeDoctorName + " — Your Appointments for " + safeDate;
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 0; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <div style="background: linear-gradient(135deg, #1e293b, #334155); padding: 25px; text-align: center;">
                    <h1 style="color: #f97316; margin: 0; font-size: 22px;">🤖 MediChotu</h1>
                    <p style="color: #94a3b8; font-size: 12px; margin-top: 4px;">Daily Appointment Schedule</p>
                </div>
                <div style="padding: 25px;">
                    <p style="color: #334155; font-size: 16px;">Good morning, <strong>Dr. %s</strong> 👋</p>
                    <p style="color: #64748b; font-size: 14px;">You have <strong style="color: #f97316;">%d appointment(s)</strong> scheduled for <strong>%s</strong>.</p>
                    
                    <div style="margin-top: 20px; border-radius: 8px; overflow: hidden; border: 1px solid #e2e8f0;">
                        <table style="width: 100%%; border-collapse: collapse; font-size: 13px;">
                            <thead>
                                <tr style="background: #f1f5f9;">
                                    <th style="padding: 10px 12px; text-align: left; color: #475569; font-weight: 600;">Time</th>
                                    <th style="padding: 10px 12px; text-align: left; color: #475569; font-weight: 600;">Patient</th>
                                    <th style="padding: 10px 12px; text-align: left; color: #475569; font-weight: 600;">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                %s
                            </tbody>
                        </table>
                    </div>
                    
                    <p style="color: #94a3b8; font-size: 12px; margin-top: 20px; text-align: center;">
                        Have a great day! — MediChotu Team
                    </p>
                </div>
            </div>
        """.formatted(safeDoctorName, totalCount, safeDate, appointmentTableHtml);

        sendHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send Patient Appointment Reminder Email
     */
    @Async
    public void sendPatientReminderEmail(String toEmail, String patientName, String doctorName, String date, String time) {
        String safePatientName = escapeHtml(patientName);
        String safeDoctorName = escapeHtml(doctorName);
        String safeDate = escapeHtml(date);
        String safeTime = escapeHtml(time);
        String subject = "⏰ Reminder: Appointment with Dr. " + safeDoctorName + " Tomorrow";
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 0; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <div style="background: linear-gradient(135deg, #f97316, #ef4444); padding: 25px; text-align: center;">
                    <h1 style="color: white; margin: 0; font-size: 22px;">🤖 MediChotu</h1>
                    <p style="color: rgba(255,255,255,0.8); font-size: 12px; margin-top: 4px;">Appointment Reminder</p>
                </div>
                <div style="padding: 25px;">
                    <p style="color: #334155; font-size: 16px;">Hello, <strong>%s</strong> 👋</p>
                    <p style="color: #64748b; font-size: 14px;">This is a friendly reminder about your upcoming appointment:</p>
                    
                    <div style="background: #f8fafc; border-radius: 10px; padding: 20px; margin: 15px 0; border-left: 4px solid #f97316;">
                        <table style="font-size: 14px; color: #334155;">
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Doctor</td>
                                <td style="padding: 6px 0; font-weight: 600;">Dr. %s</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Date</td>
                                <td style="padding: 6px 0; font-weight: 600;">%s</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Time</td>
                                <td style="padding: 6px 0; font-weight: 600;">%s</td>
                            </tr>
                        </table>
                    </div>
                    
                    <p style="color: #64748b; font-size: 13px;">Please arrive 10 minutes early. If you need to reschedule, please do so through the MediChotu app.</p>
                    
                    <p style="color: #94a3b8; font-size: 12px; margin-top: 20px; text-align: center;">
                        Stay healthy! — MediChotu Team
                    </p>
                </div>
            </div>
        """.formatted(safePatientName, safeDoctorName, safeDate, safeTime);

        sendHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send Follow-Up Reminder Email to Patient
     */
    @Async
    public void sendFollowUpReminderEmail(String toEmail, String patientName, String doctorName, String followUpDate) {
        String safePatientName = escapeHtml(patientName);
        String safeDoctorName = escapeHtml(doctorName);
        String safeDate = escapeHtml(followUpDate);
        String subject = "🔔 Follow-Up Reminder: Visit Dr. " + safeDoctorName + " Tomorrow";
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 0; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <div style="background: linear-gradient(135deg, #8b5cf6, #6366f1); padding: 25px; text-align: center;">
                    <h1 style="color: white; margin: 0; font-size: 22px;">🤖 MediChotu</h1>
                    <p style="color: rgba(255,255,255,0.8); font-size: 12px; margin-top: 4px;">Follow-Up Reminder</p>
                </div>
                <div style="padding: 25px;">
                    <p style="color: #334155; font-size: 16px;">Hello, <strong>%s</strong> 👋</p>
                    <p style="color: #64748b; font-size: 14px;">Your doctor recommended a follow-up visit. Here are the details:</p>
                    
                    <div style="background: #f8fafc; border-radius: 10px; padding: 20px; margin: 15px 0; border-left: 4px solid #8b5cf6;">
                        <table style="font-size: 14px; color: #334155;">
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Doctor</td>
                                <td style="padding: 6px 0; font-weight: 600;">Dr. %s</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Recommended Date</td>
                                <td style="padding: 6px 0; font-weight: 600;">%s</td>
                            </tr>
                        </table>
                    </div>
                    
                    <p style="color: #64748b; font-size: 13px;">Please book your follow-up appointment through MediChotu. Your health is our priority!</p>
                    
                    <p style="color: #94a3b8; font-size: 12px; margin-top: 20px; text-align: center;">
                        Stay healthy! — MediChotu Team
                    </p>
                </div>
            </div>
        """.formatted(safePatientName, safeDoctorName, safeDate);

        sendHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send Appointment Confirmation Email to Patient when doctor confirms.
     */
    @Async
    public void sendAppointmentConfirmationEmail(String toEmail, String patientName, String doctorName,
                                                  String date, String time, String bookingId) {
        String safePatientName = escapeHtml(patientName);
        String safeDoctorName = escapeHtml(doctorName);
        String safeDate = escapeHtml(date);
        String safeTime = escapeHtml(time);
        String safeBookingId = escapeHtml(bookingId != null ? bookingId : "N/A");
        String subject = "✅ Appointment Confirmed — Dr. " + safeDoctorName + " on " + safeDate;
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 0; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <div style="background: linear-gradient(135deg, #4f46e5, #6366f1); padding: 25px; text-align: center;">
                    <h1 style="color: white; margin: 0; font-size: 22px;">🤖 MediChotu</h1>
                    <p style="color: rgba(255,255,255,0.8); font-size: 12px; margin-top: 4px;">Appointment Confirmed</p>
                </div>
                <div style="padding: 25px;">
                    <p style="color: #334155; font-size: 16px;">Hello, <strong>%s</strong> 👋</p>
                    <p style="color: #64748b; font-size: 14px;">Great news! Your appointment has been <strong style="color: #16a34a;">confirmed</strong> by your doctor.</p>
                    
                    <div style="background: #f0fdf4; border-radius: 10px; padding: 20px; margin: 15px 0; border-left: 4px solid #16a34a;">
                        <table style="font-size: 14px; color: #334155;">
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Booking ID</td>
                                <td style="padding: 6px 0; font-weight: 600; font-family: monospace;">%s</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Doctor</td>
                                <td style="padding: 6px 0; font-weight: 600;">Dr. %s</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Date</td>
                                <td style="padding: 6px 0; font-weight: 600;">%s</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Time</td>
                                <td style="padding: 6px 0; font-weight: 600;">%s</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 15px 6px 0; color: #94a3b8; font-weight: 500;">Status</td>
                                <td style="padding: 6px 0; font-weight: 600; color: #16a34a;">✅ CONFIRMED</td>
                            </tr>
                        </table>
                    </div>
                    
                    <p style="color: #64748b; font-size: 13px;">Please arrive 10 minutes early. You can download your receipt from the MediChotu dashboard.</p>
                    
                    <p style="color: #94a3b8; font-size: 12px; margin-top: 20px; text-align: center;">
                        Stay healthy! — MediChotu Team
                    </p>
                </div>
            </div>
        """.formatted(safePatientName, safeBookingId, safeDoctorName, safeDate, safeTime);

        sendHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Core method to send HTML emails via JavaMailSender.
     * Retries up to 3 times with exponential backoff on transient mail failures.
     */
    @Retryable(retryFor = MessagingException.class, maxAttempts = 3, backoff = @Backoff(delay = 2000, multiplier = 2))
    public void sendHtmlEmail(String to, String subject, String htmlBody) {
        try {
            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");
            helper.setFrom(fromAddress);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(htmlBody, true); // true = HTML

            mailSender.send(mimeMessage);
            log.info("✅ Email sent successfully to: {}", to);
        } catch (MessagingException e) {
            log.error("❌ Failed to send email to: {} — {}", to, e.getMessage());
        }
    }

    /**
     * Send email verification link to user (Patient, Doctor, Receptionist).
     * Contains a verification link with token for email confirmation.
     */
    @Async
    public void sendEmailVerificationEmail(String toEmail, String userName, String verificationToken, String frontendUrl) {
        String safeUserName = escapeHtml(userName);
        String subject = "🔐 MediChotu — Verify Your Email Address";
        String verificationLink = frontendUrl + "/verify-email?token=" + verificationToken;
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 30px; border: 1px solid #e2e8f0; border-radius: 12px;">
                <div style="text-align: center; margin-bottom: 25px;">
                    <h1 style="color: #f97316; margin: 0;">🤖 MediChotu</h1>
                    <p style="color: #64748b; font-size: 14px;">Health Care Management System</p>
                </div>
                
                <div style="background: #f0f9ff; border-left: 4px solid #f97316; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                    <p style="color: #334155; font-size: 16px; margin: 0;">Hello, <strong>%s</strong>! 👋</p>
                </div>
                
                <p style="color: #64748b; font-size: 14px; line-height: 1.6;">
                    Thank you for registering with MediChotu. To complete your registration and activate your account, 
                    please verify your email address by clicking the button below:
                </p>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="%s" style="display: inline-block; background: #f97316; color: white; padding: 14px 40px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 16px;">
                        ✓ Verify Email Address
                    </a>
                </div>
                
                <p style="color: #94a3b8; font-size: 12px; line-height: 1.6;">
                    Or copy this link into your browser:<br>
                    <code style="background: #f1f5f9; padding: 8px; border-radius: 4px; word-break: break-all;">%s</code>
                </p>
                
                <div style="border-top: 1px solid #e2e8f0; padding-top: 20px; margin-top: 25px;">
                    <p style="color: #94a3b8; font-size: 12px; margin: 0;">
                        This verification link will expire in 24 hours. If you did not create this account, please ignore this email.
                    </p>
                    <p style="color: #94a3b8; font-size: 12px; margin-top: 10px;">
                        MediChotu Team — Your Health, Our Priority
                    </p>
                </div>
            </div>
        """.formatted(safeUserName, verificationLink, verificationLink);
        
        sendHtmlEmail(toEmail, subject, htmlBody);
    }
}