@php
    $font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
@endphp
{{--
    Same look as the emails Meenits sends (MeenitsApp: components/mail/layout).
    Tables and inline styles because email apps need them; the <style> block
    only adds phone sizes and dark colours.
--}}
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="x-apple-disable-message-reformatting" />
    <meta name="format-detection" content="telephone=no, date=no, address=no, email=no" />
    <meta name="color-scheme" content="light dark" />
    <meta name="supported-color-schemes" content="light dark" />
    <title>You've been invited to join {{ $teamName }} on MeenitsTrac</title>
    <style type="text/css">
        body { margin: 0 !important; padding: 0 !important; width: 100% !important; }
        img { border: 0; outline: none; text-decoration: none; }
        table { border-collapse: separate; }
        @media only screen and (max-width: 620px) {
            .m-outer { padding: 0 0 28px 0 !important; }
            .m-wrap { width: 100% !important; }
            .m-band { padding: 24px 22px 26px 22px !important; border-radius: 0 !important; }
            .m-pad { padding: 26px 22px 32px 22px !important; border-radius: 0 !important; }
            .m-foot { padding: 22px 22px 0 22px !important; }
            .m-head { font-size: 26px !important; padding-top: 26px !important; }
            .m-btn { width: 100% !important; }
            .m-btn a { display: block !important; }
        }
        :root { color-scheme: light dark; supported-color-schemes: light dark; }
        @media (prefers-color-scheme: dark) {
            .m-page { background-color: #171412 !important; }
            .m-pad { background-color: #231F1D !important; border-color: #3A3431 !important; }
            .m-ink { color: #EDE6DA !important; }
            .m-soft { color: #B9AEA3 !important; }
            .m-link { color: #B9D49F !important; }
            .m-box { background-color: #2D2826 !important; }
            .m-line { border-color: #3A3431 !important; }
            .m-btn td { background-color: #F1E5A1 !important; }
            .m-btn a { color: #24201F !important; }
        }
    </style>
</head>
<body class="m-page" style="margin:0; padding:0; background-color:#F9F8F3;">

    {{-- The inbox preview line. The blanks stop the body text running on after it. --}}
    <div style="display:none; max-height:0; overflow:hidden; opacity:0; mso-hide:all; font-size:1px; line-height:1px; color:#F9F8F3;">{{ $inviterName }} invited you.@if ($expiresAt) The invitation ends on {{ $expiresAt }}.@endif {!! str_repeat('&#847;&zwnj;&nbsp;', 60) !!}</div>

    <table role="presentation" class="m-page" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F9F8F3" style="background-color:#F9F8F3;">
        <tr>
            <td class="m-outer" align="center" style="padding:32px 16px 36px 16px;">
                <table role="presentation" class="m-wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px; max-width:600px;">
                    <tr>
                        <td class="m-band" align="left" bgcolor="#486C2F" style="background-color:#486C2F; padding:30px 40px 34px 40px; font-family:{!! $font !!};">
                                                        <img src="{{ rtrim((string) config('app.url'), '/') }}/logo-mark-dark.png" width="150" alt="Meenits" style="display:block; width:150px; height:auto; font-family:{!! $font !!}; font-size:20px; line-height:24px; font-weight:700; color:#F1E5A1;" />
                            <h1 class="m-head" style="margin:0; padding:34px 0 0 0; font-size:32px; line-height:1.2; font-weight:600; color:#FFFFFF; word-break:break-word;">Join {{ $teamName }}</h1>
                        </td>
                    </tr>
                    <tr>
                        <td class="m-pad m-ink" align="left" bgcolor="#FFFFFF" style="background-color:#FFFFFF; border:1px solid #E3DFD6; border-top:0; padding:32px 40px 40px 40px; font-family:{!! $font !!}; font-size:16px; line-height:1.55; color:#524646;">
                            <p class="m-ink" style="margin:0; font-size:16px; line-height:1.55; color:#524646; word-break:break-word;">
                                <strong>{{ $inviterName }}</strong> invited you to join <strong>{{ $teamName }}</strong> on MeenitsTrac
                                as {{ in_array(strtolower($role[0] ?? ''), ['a', 'e', 'i', 'o', 'u'], true) ? 'an' : 'a' }} <strong>{{ $role }}</strong>.
                            </p>
                            {{-- The colour sits on the <td>: Outlook drops the padding of a styled <a>. --}}
                            <table role="presentation" class="m-btn" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0 0;">
                                <tr>
                                    <td align="center" bgcolor="#486C2F" style="background-color:#486C2F;">
                                        <a href="{{ $acceptUrl }}" target="_blank" rel="noopener" style="display:inline-block; padding:15px 26px; font-family:{!! $font !!}; font-size:16px; line-height:20px; font-weight:600; color:#FFFFFF; text-decoration:none;">Accept invitation</a>
                                    </td>
                                </tr>
                            </table>
                            <p class="m-soft" style="margin:24px 0 0 0; font-size:14px; line-height:1.55; color:#6E6161;">
                                @if ($expiresAt)
                                    This invitation ends on {{ $expiresAt }}. After that, ask {{ $inviterFirst }} for a new one.
                                @endif
                                If you weren't expecting it, you can ignore this email.
                            </p>
                            <p class="m-soft" style="margin:24px 0 0 0; font-size:14px; line-height:1.55; color:#6E6161;">
                                If the button doesn't work, paste this into your browser:<br />
                                <a class="m-link" href="{{ $acceptUrl }}" style="color:#385524; word-break:break-all;">{{ $acceptUrl }}</a>
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td class="m-foot m-soft" align="left" style="padding:22px 40px 0 40px; font-family:{!! $font !!}; font-size:13px; line-height:1.6; color:#6E6161;">
                            You're getting this because {{ $inviterName }} invited this address to MeenitsTrac.<br />
                            &copy; {{ date('Y') }} Meenits. <a class="m-soft" href="https://meenits.app" style="color:#6E6161; text-decoration:underline;">meenits.app</a>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

</body>
</html>
