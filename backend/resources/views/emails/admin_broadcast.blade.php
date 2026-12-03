<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{{ $emailSubject ?? 'Irshad Update' }}</title>
</head>
<body style="margin:0;padding:24px 16px;background-color:#ffffff;color:#1f2937;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;">
<div style="max-width:600px;margin:0 auto;">
<p style="margin:0 0 16px;">As-salamu alaykum, {{ $firstName }},</p>

@foreach($bodyParagraphs as $paragraph)
@if(trim($paragraph) !== '')
<p style="margin:0 0 14px;">{{ trim($paragraph) }}</p>
@endif
@endforeach

@if($basket)
<p style="margin:18px 0 14px;padding-left:12px;border-left:3px solid #15803d;color:#111827;">
<strong>{{ $basket->name }}</strong>
@if(!empty($basket->tagline))
<br><span style="color:#4b5563;">{{ $basket->tagline }}</span>
@endif
@if(!empty($basket->description))
<br>{{ $basket->description }}
@endif
@if(!empty($basketSymbols))
<br><strong>Constituents:</strong> {{ count($basketSymbols) }} AAOIFI-Screened NGX Equities
@endif
</p>
@endif

@if(!empty($ctaUrl) && !empty($ctaLabel))
<p style="margin:18px 0 20px;">
{{ $ctaLabel }}: <a href="{{ $ctaUrl }}" style="color:#15803d;text-decoration:underline;">{{ $ctaUrl }}</a>
</p>
@endif

<p style="margin:22px 0 0;color:#374151;">
May Allah place barakah in your wealth and decisions.<br>
Jazakallah Khair,<br>
The Irshad Team
</p>
</div>
</body>
</html>
