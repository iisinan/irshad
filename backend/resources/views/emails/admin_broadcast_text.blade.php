As-salamu alaykum, {{ $firstName }},

@foreach($bodyParagraphs as $paragraph)
@if(trim($paragraph) !== '')
{{ trim($paragraph) }}

@endif
@endforeach
@if($basket)
{{ $basket->name }}
@if(!empty($basket->tagline))
{{ $basket->tagline }}
@endif
@if(!empty($basket->description))
{{ $basket->description }}
@endif
@if(!empty($basketSymbols))
Constituents: {{ count($basketSymbols) }} AAOIFI-Screened NGX Equities
@endif

@endif
@if(!empty($ctaUrl) && !empty($ctaLabel))
{{ $ctaLabel }}: {{ $ctaUrl }}

@endif
May Allah place barakah in your wealth and decisions.
Jazakallah Khair,
The Irshad Team
