<x-mail::message>
# As-salamu alaykum, {{ $firstName }}!

@foreach($bodyParagraphs as $paragraph)
@if(trim($paragraph) !== '')
{{ trim($paragraph) }}

@endif
@endforeach
@if($basket)
<x-mail::panel>
**Irshad Thematic Basket: {{ $basket->name }}**
@if(!empty($basket->tagline))
<br>{{ $basket->tagline }}
@endif
@if(!empty($basket->description))
<br><br>{{ $basket->description }}
@endif
@if(!empty($basketSymbols))
<br><br>**Constituents:** {{ count($basketSymbols) }} AAOIFI-Screened NGX Equities
@endif
</x-mail::panel>
@endif

@if(!empty($ctaUrl) && !empty($ctaLabel))
<x-mail::button :url="$ctaUrl">
{{ $ctaLabel }}
</x-mail::button>
@endif

May Allah place barakah in your wealth and decisions.<br>
Jazakallah Khair,<br>
**The Irshad Team**
</x-mail::message>
