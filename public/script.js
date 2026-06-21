const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');

form.addEventListener('submit', async function (event) {
  event.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) {
    return;
  }

  appendMessage('user', userMessage);
  input.value = '';

  const thinkingMessage = appendLoadingMessage('bot');

  const payload = {
    conversation: [
      { role: 'user', text: userMessage }
    ]
  };

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const serverError = data?.error || data?.message || `Server returned ${response.status}`;
      throw new Error(serverError);
    }

    if (data && typeof data.result === 'string' && data.result.trim().length > 0) {
      updateMessageText(thinkingMessage, data.result);
    } else {
      updateMessageText(thinkingMessage, 'Sorry, no response received.');
    }
  } catch (error) {
    console.error('Chat request failed:', error);
    const errorMessage = error?.message || 'Failed to get response from server.';
    updateMessageText(thinkingMessage, `Failed to get response from server: ${errorMessage}`);
  }
});

function appendMessage(sender, text) {
  const messageEl = document.createElement('div');
  messageEl.classList.add('message', sender, 'fade-in');

  const content = document.createElement('div');
  content.classList.add('message-content');
  content.textContent = text;

  const meta = document.createElement('div');
  meta.classList.add('meta');
  const time = document.createElement('span');
  time.classList.add('time');
  time.textContent = new Date().toLocaleTimeString();

  const actions = document.createElement('div');
  actions.classList.add('actions');

  const copyBtn = document.createElement('button');
  copyBtn.classList.add('btn', 'copy-btn');
  copyBtn.type = 'button';
  copyBtn.title = 'Copy';
  copyBtn.textContent = 'Copy';
  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(content.innerText).catch(() => {});
  });

  const likeBtn = document.createElement('button');
  likeBtn.classList.add('btn', 'like-btn');
  likeBtn.type = 'button';
  likeBtn.title = 'Like';
  likeBtn.textContent = '♡';
  likeBtn.dataset.liked = 'false';
  likeBtn.addEventListener('click', () => {
    const liked = likeBtn.dataset.liked === 'true';
    likeBtn.dataset.liked = (!liked).toString();
    likeBtn.textContent = liked ? '♡' : '♥';
    likeBtn.classList.toggle('liked', !liked);
  });

  actions.appendChild(copyBtn);
  actions.appendChild(likeBtn);

  meta.appendChild(time);
  meta.appendChild(actions);

  messageEl.appendChild(content);
  messageEl.appendChild(meta);

  chatBox.appendChild(messageEl);
  // ensure transition runs
  requestAnimationFrame(() => messageEl.classList.remove('fade-in'));
  chatBox.scrollTop = chatBox.scrollHeight;
  return messageEl;
}

function appendLoadingMessage(sender) {
  const messageEl = document.createElement('div');
  messageEl.classList.add('message', sender, 'loading');

  const content = document.createElement('div');
  content.classList.add('message-content');

  const loader = document.createElement('span');
  loader.classList.add('loader');
  content.appendChild(loader);

  const text = document.createElement('span');
  text.classList.add('loader-text');
  text.textContent = 'Loading...';
  content.appendChild(text);

  const meta = document.createElement('div');
  meta.classList.add('meta');
  const time = document.createElement('span');
  time.classList.add('time');
  time.textContent = new Date().toLocaleTimeString();

  meta.appendChild(time);

  messageEl.appendChild(content);
  messageEl.appendChild(meta);

  chatBox.appendChild(messageEl);
  requestAnimationFrame(() => messageEl.classList.remove('fade-in'));
  chatBox.scrollTop = chatBox.scrollHeight;
  return messageEl;
}

function updateMessageText(messageEl, text) {
  if (!messageEl) return;
  messageEl.classList.remove('loading');
  const content = messageEl.querySelector('.message-content');
  if (!content) return;
  content.innerHTML = '';

  if (messageEl.classList.contains('bot')) {
    content.innerHTML = formatAiReply(text);
  } else {
    content.textContent = text;
  }

  // set/update time
  const timeEl = messageEl.querySelector('.time');
  if (timeEl) timeEl.textContent = new Date().toLocaleTimeString();

  // add actions if missing (copy & like)
  let actions = messageEl.querySelector('.actions');
  if (!actions) {
    actions = document.createElement('div');
    actions.classList.add('actions');

    const copyBtn = document.createElement('button');
    copyBtn.classList.add('btn', 'copy-btn');
    copyBtn.type = 'button';
    copyBtn.title = 'Copy';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(content.innerText).catch(() => {});
    });

    const likeBtn = document.createElement('button');
    likeBtn.classList.add('btn', 'like-btn');
    likeBtn.type = 'button';
    likeBtn.title = 'Like';
    likeBtn.textContent = '♡';
    likeBtn.dataset.liked = 'false';
    likeBtn.addEventListener('click', () => {
      const liked = likeBtn.dataset.liked === 'true';
      likeBtn.dataset.liked = (!liked).toString();
      likeBtn.textContent = liked ? '♡' : '♥';
      likeBtn.classList.toggle('liked', !liked);
    });

    actions.appendChild(copyBtn);
    actions.appendChild(likeBtn);

    const meta = messageEl.querySelector('.meta');
    if (meta) meta.appendChild(actions);
  }

  // show with a small fade-in
  messageEl.classList.add('fade-in');
  requestAnimationFrame(() => messageEl.classList.remove('fade-in'));
  chatBox.scrollTop = chatBox.scrollHeight;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatInlineMarkdown(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/_(.+?)_/g, '<em>$1</em>');
}

function formatAiReply(text) {
  const escaped = escapeHtml(text);
  const lines = escaped.split(/\r?\n/);
  let html = '';
  let inList = false;
  let listType = null;

  function closeList() {
    if (!inList) return '';
    const closing = listType === 'ol' ? '</ol>' : '</ul>';
    inList = false;
    listType = null;
    return closing;
  }

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      html += closeList() + '<p></p>';
      return;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      html += closeList();
      html += `<h${headingMatch[1].length}>${formatInlineMarkdown(headingMatch[2])}</h${headingMatch[1].length}>`;
      return;
    }

    if (/^(-{3,}|_{3,}|\*{3,})$/.test(trimmed)) {
      html += closeList() + '<hr />';
      return;
    }

    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (orderedMatch) {
      if (!inList || listType !== 'ol') {
        html += closeList() + '<ol>';
        inList = true;
        listType = 'ol';
      }
      html += `<li>${formatInlineMarkdown(orderedMatch[2])}</li>`;
      return;
    }

    const unorderedMatch = trimmed.match(/^[-*+]\s+(.*)$/);
    if (unorderedMatch) {
      if (!inList || listType !== 'ul') {
        html += closeList() + '<ul>';
        inList = true;
        listType = 'ul';
      }
      html += `<li>${formatInlineMarkdown(unorderedMatch[1])}</li>`;
      return;
    }

    html += closeList() + `<p>${formatInlineMarkdown(trimmed)}</p>`;
  });

  html += closeList();
  return html;
}
