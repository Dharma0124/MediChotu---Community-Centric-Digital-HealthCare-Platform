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

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${medichotu.mail.from:noreply@medichotu.com}")
    private String fromAddress;

    @Value("${medichotu.mail.brand-name:MediChotu}")
    private String brandName;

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
     * Applies configurable branding to subject/body so templates stay reusable.
     */
    private void sendBrandedHtmlEmail(String to, String subject, String htmlBody) {
        String brandedSubject = subject.replace("MediChotu", brandName);
        String brandedBody = htmlBody.replace("MediChotu", escapeHtml(brandName));
        sendHtmlEmail(to, brandedSubject, brandedBody);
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

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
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

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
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

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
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

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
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

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send appointment booked acknowledgement email to patient.
     * This is sent immediately after booking with PENDING status details.
     */
    @Async
    public void sendAppointmentBookedEmail(String toEmail, String patientName, String doctorName,
                                            String date, String time, String bookingId) {
        String safePatientName = escapeHtml(patientName);
        String safeDoctorName = escapeHtml(doctorName);
        String safeDate = escapeHtml(date);
        String safeTime = escapeHtml(time);
        String safeBookingId = escapeHtml(bookingId != null ? bookingId : "N/A");

        String subject = "🗓️ Appointment Booked — Dr. " + safeDoctorName + " on " + safeDate;
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 0; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <div style="background: linear-gradient(135deg, #2563eb, #4f46e5); padding: 25px; text-align: center;">
                    <h1 style="color: white; margin: 0; font-size: 22px;">🤖 MediChotu</h1>
                    <p style="color: rgba(255,255,255,0.85); font-size: 12px; margin-top: 4px;">Appointment Booked</p>
                </div>
                <div style="padding: 25px;">
                    <p style="color: #334155; font-size: 16px;">Hello, <strong>%s</strong> 👋</p>
                    <p style="color: #64748b; font-size: 14px;">Your appointment request has been booked successfully. Here are your details:</p>

                    <div style="background: #eff6ff; border-radius: 10px; padding: 20px; margin: 15px 0; border-left: 4px solid #2563eb;">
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
                                <td style="padding: 6px 0; font-weight: 600; color: #d97706;">⏳ PENDING CONFIRMATION</td>
                            </tr>
                        </table>
                    </div>

                    <p style="color: #64748b; font-size: 13px;">You will receive another update once the doctor confirms your appointment.</p>
                </div>
            </div>
        """.formatted(safePatientName, safeBookingId, safeDoctorName, safeDate, safeTime);

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send appointment cancellation email.
     */
    @Async
    public void sendAppointmentCancellationEmail(String toEmail, String recipientName, String doctorName,
                                                 String date, String time, String bookingId) {
        String safeRecipientName = escapeHtml(recipientName);
        String safeDoctorName = escapeHtml(doctorName);
        String safeDate = escapeHtml(date);
        String safeTime = escapeHtml(time);
        String safeBookingId = escapeHtml(bookingId != null ? bookingId : "N/A");

        String subject = "Cancelled: Appointment with Dr. " + safeDoctorName + " on " + safeDate;
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
                <h2 style="margin: 0 0 8px; color: #b91c1c;">Appointment Cancelled</h2>
                <p style="color: #334155;">Hello <strong>%s</strong>,</p>
                <p style="color: #475569;">Your appointment has been cancelled.</p>
                <div style="background: #fef2f2; border-left: 4px solid #ef4444; border-radius: 8px; padding: 14px; margin: 14px 0;">
                    <p style="margin: 4px 0;"><strong>Booking ID:</strong> %s</p>
                    <p style="margin: 4px 0;"><strong>Doctor:</strong> Dr. %s</p>
                    <p style="margin: 4px 0;"><strong>Date:</strong> %s</p>
                    <p style="margin: 4px 0;"><strong>Time:</strong> %s</p>
                </div>
                <p style="color: #64748b; font-size: 13px;">Please use MediChotu to book another available slot.</p>
            </div>
        """.formatted(safeRecipientName, safeBookingId, safeDoctorName, safeDate, safeTime);

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send appointment reschedule email.
     */
    @Async
    public void sendAppointmentRescheduledEmail(String toEmail, String recipientName, String doctorName,
                                                String oldDate, String oldTime,
                                                String newDate, String newTime,
                                                String newBookingId) {
        String safeRecipientName = escapeHtml(recipientName);
        String safeDoctorName = escapeHtml(doctorName);
        String safeOldDate = escapeHtml(oldDate);
        String safeOldTime = escapeHtml(oldTime);
        String safeNewDate = escapeHtml(newDate);
        String safeNewTime = escapeHtml(newTime);
        String safeBookingId = escapeHtml(newBookingId != null ? newBookingId : "N/A");

        String subject = "Rescheduled: Appointment with Dr. " + safeDoctorName + " to " + safeNewDate;
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
                <h2 style="margin: 0 0 8px; color: #1d4ed8;">Appointment Rescheduled</h2>
                <p style="color: #334155;">Hello <strong>%s</strong>,</p>
                <p style="color: #475569;">Your appointment has been successfully moved to a new slot.</p>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 14px 0;">
                    <div style="background: #fff7ed; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 12px;">
                        <p style="margin: 4px 0; font-weight: 600; color: #9a3412;">Previous</p>
                        <p style="margin: 4px 0;"><strong>Date:</strong> %s</p>
                        <p style="margin: 4px 0;"><strong>Time:</strong> %s</p>
                    </div>
                    <div style="background: #eff6ff; border-left: 4px solid #2563eb; border-radius: 8px; padding: 12px;">
                        <p style="margin: 4px 0; font-weight: 600; color: #1d4ed8;">Updated</p>
                        <p style="margin: 4px 0;"><strong>Date:</strong> %s</p>
                        <p style="margin: 4px 0;"><strong>Time:</strong> %s</p>
                    </div>
                </div>
                <p style="margin: 4px 0;"><strong>Doctor:</strong> Dr. %s</p>
                <p style="margin: 4px 0;"><strong>New Booking ID:</strong> %s</p>
            </div>
        """.formatted(safeRecipientName, safeOldDate, safeOldTime, safeNewDate, safeNewTime, safeDoctorName, safeBookingId);

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send critical alert email to receptionist.
     */
    @Async
    public void sendReceptionistCriticalAlertEmail(String toEmail, String receptionistName, String alertTitle, String details) {
        String safeName = escapeHtml(receptionistName);
        String safeTitle = escapeHtml(alertTitle);
        String safeDetails = escapeHtml(details);

        String subject = "[Critical Alert] " + safeTitle;
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
                <h2 style="margin: 0 0 8px; color: #b45309;">MediChotu Critical Reception Alert</h2>
                <p style="color: #334155;">Hello <strong>%s</strong>,</p>
                <p style="color: #475569;">%s</p>
                <div style="background: #fff7ed; border-left: 4px solid #f97316; border-radius: 8px; padding: 12px; margin-top: 12px; white-space: pre-line; color: #334155;">
                    %s
                </div>
            </div>
        """.formatted(safeName, safeTitle, safeDetails);

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
    }

    /**
     * Send exact-time appointment reminder email for durable reminder worker.
     * Kept synchronous so worker can retry on failure.
     */
    public void sendAppointmentTimeReminderEmail(String toEmail, String patientName, String doctorName, String date, String time) {
        String safePatientName = escapeHtml(patientName);
        String safeDoctorName = escapeHtml(doctorName);
        String safeDate = escapeHtml(date);
        String safeTime = escapeHtml(time);

        String subject = "🔔 It's Time: Appointment with Dr. " + safeDoctorName;
        String htmlBody = """
            <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 0; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <div style="background: linear-gradient(135deg, #0f766e, #0ea5e9); padding: 25px; text-align: center;">
                    <h1 style="color: white; margin: 0; font-size: 22px;">🤖 MediChotu</h1>
                    <p style="color: rgba(255,255,255,0.85); font-size: 12px; margin-top: 4px;">Appointment Starting Reminder</p>
                </div>
                <div style="padding: 25px;">
                    <p style="color: #334155; font-size: 16px;">Hello, <strong>%s</strong> 👋</p>
                    <p style="color: #64748b; font-size: 14px;">Your appointment is scheduled now. Please be ready.</p>
                    <div style="background: #f8fafc; border-radius: 10px; padding: 20px; margin: 15px 0; border-left: 4px solid #0ea5e9;">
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
                </div>
            </div>
        """.formatted(safePatientName, safeDoctorName, safeDate, safeTime);

        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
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
            throw new RuntimeException("Failed to send email", e);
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
        String encodedEmail = URLEncoder.encode(toEmail, StandardCharsets.UTF_8);
        String encodedToken = URLEncoder.encode(verificationToken, StandardCharsets.UTF_8);
        String verificationLink = frontendUrl + "/verify-email?email=" + encodedEmail + "&token=" + encodedToken;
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
        
        sendBrandedHtmlEmail(toEmail, subject, htmlBody);
    }
}