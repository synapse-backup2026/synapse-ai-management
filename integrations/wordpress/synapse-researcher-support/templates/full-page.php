<?php defined('ABSPATH') || exit; ?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
 <meta charset="<?= esc_attr(get_bloginfo('charset')) ?>">
 <meta name="viewport" content="width=device-width, initial-scale=1">
 <meta name="robots" content="noindex,follow">
 <title>تیکت و پشتیبانی پژوهشگران | SYNAPSE</title>
 <link rel="stylesheet" href="<?= esc_url(plugins_url('assets/font.css', SSR_MAIN_FILE)) ?>">
 <link rel="stylesheet" href="<?= esc_url(plugins_url('assets/full-page.css', SSR_MAIN_FILE)) ?>">
 <script defer src="<?= esc_url(plugins_url('assets/form.js', SSR_MAIN_FILE)) ?>"></script>
</head>
<body class="synapse-support-page">
 <div class="synapse-support-navigation"><a href="<?= esc_url(home_url('/')) ?>">بازگشت به سایت</a></div>
 <?= Synapse_Researcher_Support::shortcode() ?>
</body>
</html>
