/*
	Paradigm Shift by HTML5 UP
	html5up.net | @ajlkn
	Free for personal and commercial use under the CCA 3.0 license (html5up.net/license)
*/

(function($) {

	var	$window = $(window),
		$body = $('body');

	// Play initial animations on page load.
		$window.on('load', function() {
			window.setTimeout(function() {
				$body.removeClass('is-preload');
			}, 100);
		});

		var prefersReducedMotion = function() {
			return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		};

	// Smooth in-page navigation.
		$('.scrolly').on('click', function(event) {
			var selector = $(this).attr('href'),
				target = selector && selector.charAt(0) === '#' ? document.querySelector(selector) : null;

			if (!target)
				return;

			event.preventDefault();
			target.scrollIntoView({
				behavior: prefersReducedMotion() ? 'auto' : 'smooth'
			});
		});

	// Portfolio data.
		var renderProject = function($container, categoryName, category, project) {
			var label = project.galleryLabel || project.title || '攝影作品',
				directory = category.imageDirectory + '/',
				previewCount = 6,
				limited = categoryName === 'event' && project.photos.length > previewCount,
				$group = $('<section />', {
					'class': 'portfolio-group',
					id: project.id
				}),
				$meta = $('<span class="portfolio-group-meta"></span>'),
				$gallery = $('<div class="gallery portfolio-gallery"></div>')
					.data('project', project);

			if (project.year) {
				$meta.append($('<time />', {
					datetime: project.year,
					text: project.year
				}));

				if (project.type)
					$meta.append(document.createTextNode('・' + project.type));
			}
			else
				$meta.text(project.meta || project.type || '');

			if ($meta.text())
				$group.append($meta);

			$group.append($('<h2 class="portfolio-group-title"></h2>').text(project.title), $gallery);

			$.each(project.photos, function(index, photo) {
				var thumbnail = directory + category.thumbnailDirectory + '/' + photo.file,
					medium = directory + category.mediumDirectory + '/' + photo.file,
					fallbackAlt = label + '第' + (index + 1) + '張',
					// .attr() keeps width/height as HTML attributes; $(html, props) would set inline styles.
					$image = $('<img />').attr({
						width: photo.w,
						height: photo.h,
						alt: photo.alt === undefined ? fallbackAlt : photo.alt,
						loading: 'lazy',
						decoding: 'async',
						fetchpriority: 'low',
						sizes: 'auto, (max-width: 600px) 90vw, (max-width: 1200px) 55vw, 720px',
						srcset: thumbnail + ' 720w, ' + medium + ' 1200w',
						src: thumbnail
					});

				$('<a />', {
					href: directory + photo.file,
					'aria-label': '放大查看' + (photo.alt || fallbackAlt)
				})
					.css('--photo-ratio', photo.w / photo.h)
					.prop('hidden', limited && index >= previewCount)
					.append($image)
					.appendTo($gallery);
			});

			if (limited) {
				var galleryId = project.id + '-photos',
					$extraPhotos = $gallery.children('a').slice(previewCount),
					showAll = '顯示全部 ' + project.photos.length + ' 張',
					showFewer = '收起照片',
					$toggle = $('<button />', {
						type: 'button',
						'class': 'portfolio-gallery-toggle',
						'aria-controls': galleryId,
						'aria-expanded': 'false',
						'aria-label': showAll + '（' + label + '）',
						text: showAll
					});

				$gallery.attr('id', galleryId);
				$toggle.on('click', function() {
					var expanded = this.getAttribute('aria-expanded') === 'false',
						action = expanded ? showFewer : showAll;
					$extraPhotos.prop('hidden', !expanded);
					$toggle.text(action).attr({
						'aria-expanded': String(expanded),
						'aria-label': action + '（' + label + '）'
					});
					if (expanded)
						$extraPhotos[0].focus();
				});
				$group.append($toggle);
			}

			$group.appendTo($container);
		};

		var renderPhotoCategories = function(data) {
			$('.portfolio-groups[data-portfolio-category]').each(function() {
				var $container = $(this),
					categoryName = $container.attr('data-portfolio-category'),
					category = data.categories && data.categories[categoryName];

				$container.empty().attr('aria-busy', 'false');

				if (!category || !category.projects)
					throw new Error('找不到作品分類：' + categoryName);

				$.each(category.projects, function(_index, project) {
					renderProject($container, categoryName, category, project);
				});
			});
		};

		var renderVideos = function(data) {
			$('[data-portfolio-videos]').each(function() {
				var $container = $(this),
					category = data.categories && data.categories.video;

				$container.empty().attr('aria-busy', 'false');

				if (!category || !category.videos)
					throw new Error('找不到影片作品');

				$.each(category.videos, function(_index, video) {
					var id = encodeURIComponent(video.youtubeId),
						$thumbnail = $('<img />').attr({
							width: 480,
							height: 360,
							alt: '',
							loading: 'lazy',
							decoding: 'async',
							src: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'
						}),
						$play = $('<button />', {
							type: 'button',
							'class': 'video-play',
							'aria-label': '播放影片：' + video.title
						}).append($thumbnail, $('<span class="video-play-label" aria-hidden="true">播放影片</span>')),
						$frame = $('<div class="video-frame"></div>').append($play),
						$card = $('<article class="video-card"></article>')
							.append($frame, $('<h3></h3>').text(video.title));

					$play.one('click', function() {
						var $iframe = $('<iframe />', {
							src: 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1',
							title: video.title,
							referrerpolicy: 'strict-origin-when-cross-origin',
							allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
							allowfullscreen: 'allowfullscreen'
						});

						$play.replaceWith($iframe);
						$iframe[0].focus({ preventScroll: true });
					});

					$container.append($card);
				});
			});
		};

		var $portfolioDataTargets = $('.portfolio-groups[data-portfolio-category], [data-portfolio-videos]');

		if ($portfolioDataTargets.length) {
			$.ajax({
				url: 'portfolio.json?v=2',
				dataType: 'json'
			})
				.done(function(data) {
					try {
						renderPhotoCategories(data);
						renderVideos(data);
					}
					catch (error) {
						$portfolioDataTargets
							.empty()
							.attr('aria-busy', 'false')
							.append($('<p class="portfolio-data-error"></p>').text('作品資料暫時無法載入，請稍後再試。'));
						window.console.error(error);
					}
				})
				.fail(function(_request, _status, error) {
					$portfolioDataTargets
						.empty()
						.attr('aria-busy', 'false')
						.append($('<p class="portfolio-data-error"></p>').text('作品資料暫時無法載入，請稍後再試。'));
					window.console.error('portfolio.json 載入失敗：', error);
				});
		}

		if (!$('.gallery a').length && !$portfolioDataTargets.length)
			return;

	// Gallery.
		var $galleryModalHost = $('<div class="gallery gallery-lightbox-host"></div>').appendTo($body),
			$galleryModal = $('<div class="modal" tabindex="-1" role="dialog" aria-modal="true" aria-hidden="true" aria-label="作品預覽"><button type="button" class="modal-close" aria-label="關閉作品預覽"></button><button type="button" class="modal-navigation previous" aria-label="上一張"></button><div class="inner"><img alt="" /></div><div class="modal-error" role="status" hidden><p>圖片暫時無法載入，請重試或切換其他照片。</p><button type="button" class="modal-retry">重新載入</button></div><button type="button" class="modal-navigation next" aria-label="下一張"></button><div class="modal-caption" aria-live="polite" aria-atomic="true" hidden><span class="modal-project"></span><span class="modal-status"></span></div></div>').appendTo($galleryModalHost),
			$galleryImage = $galleryModal.find('img'),
			$galleryClose = $galleryModal.find('.modal-close'),
			$galleryPrevious = $galleryModal.find('.modal-navigation.previous'),
			$galleryNext = $galleryModal.find('.modal-navigation.next'),
			$galleryCaption = $galleryModal.find('.modal-caption'),
			$galleryProject = $galleryCaption.find('.modal-project'),
			$galleryStatus = $galleryModal.find('.modal-status'),
			$galleryError = $galleryModal.find('.modal-error'),
			backgroundElements = [],
			swipeStart = null;

		var isGalleryImage = function(link) {
			return /\.(jpe?g|gif|png|webp)(\?.*)?$/i.test(link.getAttribute('href') || '');
		};

		var getGalleryItems = function($link) {
			if ($link.closest('.portfolio-gallery').length)
				return $('.portfolio-gallery > a');
			if ($link.closest('.portfolio-cover').length)
				return $link;

			return $link.closest('.gallery').find('a').filter(function() {
				return isGalleryImage(this);
			});
		};

		var showGalleryImage = function(index) {
			var items = $galleryModal[0]._items || $(),
				count = items.length;

			if (!count)
				return;

			index = Math.max(0, Math.min(index, count - 1));
			var $link = items.eq(index),
				project = $link.parent('.portfolio-gallery').data('project'),
				activeControl = document.activeElement,
				href = $link.attr('href'),
				alt = $link.find('img').attr('alt') || '';

			$galleryModal[0]._index = index;
			$galleryError.prop('hidden', true);
			$galleryModal.removeClass('loaded has-error').attr('aria-busy', 'true').toggleClass('single-image', count === 1);
			$galleryImage.attr({ src: href, alt: alt });
			$galleryPrevious.prop('disabled', index === 0);
			$galleryNext.prop('disabled', index === count - 1);
			$galleryProject.text(project ? [project.title, project.year].filter(Boolean).join('・') : '');
			$galleryStatus.text((index + 1) + ' / ' + count);
			$galleryCaption.prop('hidden', !project && count === 1);
			if ($galleryModal.hasClass('visible') && (activeControl.disabled || $galleryError[0].contains(activeControl)))
				$galleryClose[0].focus({ preventScroll: true });
		};

		var moveGalleryImage = function(direction) {
			if (!$galleryModal.hasClass('visible'))
				return;

			var nextIndex = $galleryModal[0]._index + direction;
			if (nextIndex >= 0 && nextIndex < $galleryModal[0]._items.length)
				showGalleryImage(nextIndex);
		};

		var closeGallery = function() {
			if (!$galleryModal.hasClass('visible'))
				return;

			backgroundElements.forEach(function(element) {
				element.node.inert = element.inert;
			});
			backgroundElements = [];
			$body.removeClass('is-modal-open');
			document.documentElement.classList.remove('is-modal-open');
			if ($galleryModal[0]._returnFocus && $galleryModal[0]._returnFocus.isConnected)
				$galleryModal[0]._returnFocus.focus({ preventScroll: true });
			$galleryModal.removeClass('loaded visible has-error').attr({ 'aria-hidden': 'true', 'aria-busy': 'false' });
			$galleryImage.removeAttr('src').attr('alt', '');
			$galleryError.prop('hidden', true);
			$galleryModal[0]._returnFocus = null;
			$galleryModal[0]._items = null;
			swipeStart = null;
		};

		$body.on('click', '.gallery a', function(event) {

			if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !isGalleryImage(this))
				return;

			var $a = $(this),
				$items = getGalleryItems($a);

			event.preventDefault();
			event.stopPropagation();

			$galleryModal[0]._returnFocus = $a[0];
			$galleryModal[0]._items = $items;
			$galleryModal
				.addClass('visible')
				.attr('aria-hidden', 'false');
			showGalleryImage($items.index($a));
			$body.addClass('is-modal-open');
			document.documentElement.classList.add('is-modal-open');

			$galleryClose[0].focus({ preventScroll: true });
			if (!backgroundElements.length) {
				$body.children().not($galleryModalHost).each(function() {
					backgroundElements.push({ node: this, inert: this.inert });
					this.inert = true;
				});
			}

		});

		$galleryClose.on('click', closeGallery);
		$galleryModal.find('.modal-retry').on('click', function() {
			$galleryImage.removeAttr('src');
			showGalleryImage($galleryModal[0]._index || 0);
		});
		$galleryPrevious.on('click', function() { moveGalleryImage(-1); });
		$galleryNext.on('click', function() { moveGalleryImage(1); });

		$galleryModal
			.on('click', function(event) {
				if (event.target === this || $(event.target).hasClass('inner'))
					closeGallery();
			})
			.on('keydown', function(event) {

				if (event.key === 'Escape') {
					event.preventDefault();
					closeGallery();
				}
				else if (event.key === 'ArrowLeft') {
					event.preventDefault();
					moveGalleryImage(-1);
				}
				else if (event.key === 'ArrowRight') {
					event.preventDefault();
					moveGalleryImage(1);
				}

				if (event.key === 'Tab') {
					var $controls = $galleryModal.find('button:not(:disabled)').filter(':visible'),
						first = $controls[0],
						last = $controls[$controls.length - 1];

					if (!$controls.is(document.activeElement)) {
						event.preventDefault();
						(event.shiftKey ? last : first).focus();
					}
					else if (event.shiftKey && document.activeElement === first) {
						event.preventDefault();
						last.focus();
					}
					else if (!event.shiftKey && document.activeElement === last) {
						event.preventDefault();
						first.focus();
					}
				}

			})
			.on('touchstart', '.inner', function(event) {
				var touches = event.originalEvent.touches;
				swipeStart = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
			})
			.on('touchcancel', '.inner', function() { swipeStart = null; })
			.on('touchend', '.inner', function(event) {
				if (!swipeStart)
					return;
				var start = swipeStart;
				swipeStart = null;
				if (event.originalEvent.touches.length || (window.visualViewport && window.visualViewport.scale > 1))
					return;
				var touch = event.originalEvent.changedTouches[0],
					deltaX = touch.clientX - start.x,
					deltaY = touch.clientY - start.y;

				if (Math.abs(deltaX) >= 50 && Math.abs(deltaX) > Math.abs(deltaY))
					moveGalleryImage(deltaX > 0 ? -1 : 1);
			});

		$galleryImage
			.on('load', function() {
				if ($galleryModal.hasClass('visible') && this.naturalWidth > 0)
					$galleryModal.addClass('loaded').attr('aria-busy', 'false');
			})
			.on('error', function() {
				if (!$galleryModal.hasClass('visible') || !this.getAttribute('src'))
					return;
				$galleryModal.removeClass('loaded').addClass('has-error').attr('aria-busy', 'false');
				$galleryError.prop('hidden', false);
			});

})(jQuery);
