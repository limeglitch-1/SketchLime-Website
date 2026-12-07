(() => {
  const LIBRARY_KEY = 'sketchlime.projects.v1';
  const ACTIVE_PROJECT_KEY = 'sketchlime.projects.active.v1';
  const $ = (selector) => document.querySelector(selector);
  let projects = [];
  let activeProjectId = null;
  let nameDialogMode = 'create';
  let renameTargetId = null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function makeId() {
    return `project-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function showError(message) {
    window.SketchLime.showToast(message);
  }

  function saveLibrary() {
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(projects));
      if (activeProjectId) localStorage.setItem(ACTIVE_PROJECT_KEY, activeProjectId);
      else localStorage.removeItem(ACTIVE_PROJECT_KEY);
      return true;
    } catch (error) {
      showError(`تعذر حفظ قائمة المشاريع على هذا الجهاز: ${error.message}`);
      return false;
    }
  }

  function loadLibrary() {
    let rawLibrary;
    try {
      rawLibrary = localStorage.getItem(LIBRARY_KEY);
      if (rawLibrary) {
        const savedProjects = JSON.parse(rawLibrary);
        if (!Array.isArray(savedProjects) || !savedProjects.every((item) =>
          item && typeof item.id === 'string' && typeof item.name === 'string' &&
          item.project && Array.isArray(item.project.components)
        )) {
          throw new Error('بيانات مكتبة المشاريع المحفوظة غير صالحة.');
        }
        projects = savedProjects;
      }
      activeProjectId = localStorage.getItem(ACTIVE_PROJECT_KEY);
    } catch (error) {
      projects = [];
      activeProjectId = null;
      showError(`تعذر تحميل قائمة المشاريع: ${error.message}`);
      return Boolean(rawLibrary);
    }

    if (!rawLibrary && window.SketchLime.hasSavedProjectOnLoad) {
      const currentProject = window.SketchLime.getState();
      activeProjectId = makeId();
      projects.push({
        id: activeProjectId,
        name: currentProject.projectName || 'مشروعي الأول',
        updatedAt: Date.now(),
        project: currentProject
      });
      saveLibrary();
    }
    return Boolean(rawLibrary);
  }

  function formatUpdatedAt(timestamp) {
    if (!Number.isFinite(timestamp)) return 'تاريخ غير معروف';
    return new Intl.DateTimeFormat('ar', { dateStyle: 'medium' }).format(new Date(timestamp));
  }

  function projectPlatform(project) {
    return project.targetPlatform === 'android' ? 'Android' : project.targetPlatform === 'ios' ? 'iOS' : 'Android + iOS';
  }

  function renderProjectList() {
    const list = $('#project-list');
    const query = $('#project-search').value.trim().toLocaleLowerCase();
    const sortMode = $('#project-sort').value;
    const results = projects.filter((item) =>
      `${item.name} ${item.project.packageId || ''}`.toLocaleLowerCase().includes(query)
    );
    results.sort((left, right) => sortMode === 'name'
      ? left.name.localeCompare(right.name, 'ar')
      : (right.updatedAt || 0) - (left.updatedAt || 0));
    list.replaceChildren();
    $('#project-total').textContent = String(projects.length);
    $('#projects-empty').hidden = results.length > 0;
    $('#projects-empty').classList.toggle('is-hidden', results.length > 0);
    $('#projects-empty-title').textContent = projects.length ? 'لا توجد نتائج' : 'لا توجد مشاريع بعد';
    $('#projects-empty-copy').textContent = projects.length
      ? 'جرّب البحث باسم مختلف أو امسح عبارة البحث.'
      : 'أنشئ أول مشروع لك وابدأ تصميم تطبيقك بالبلوكات.';
    document.querySelectorAll('[data-create-project]').forEach((button) => {
      button.hidden = projects.length > 0 && results.length === 0;
    });

    results.forEach((item) => {
      const card = document.createElement('article');
      card.className = `project-card${item.id === activeProjectId ? ' is-active' : ''}`;

      const openButton = document.createElement('button');
      openButton.type = 'button';
      openButton.className = 'project-card-open';
      openButton.setAttribute('aria-label', `فتح ${item.name}`);
      const icon = document.createElement('span');
      icon.className = 'project-card-icon';
      icon.style.backgroundColor = /^#[0-9a-fA-F]{6}$/.test(item.project.themeColor || '') ? item.project.themeColor : '#00e676';
      icon.textContent = item.name.trim().slice(0, 1).toUpperCase() || 'S';
      const details = document.createElement('span');
      details.className = 'project-card-details';
      const title = document.createElement('b');
      title.textContent = item.name;
      const subtitle = document.createElement('small');
      subtitle.textContent = `${projectPlatform(item.project)} · ${formatUpdatedAt(item.updatedAt)}`;
      const packageId = document.createElement('span');
      packageId.className = 'project-card-package';
      packageId.textContent = item.project.packageId || 'لم يُحدد معرّف الحزمة';
      details.append(title, subtitle, packageId);
      const arrow = document.createElement('span');
      arrow.className = 'project-card-arrow';
      arrow.textContent = '‹';
      openButton.append(icon, details, arrow);
      openButton.addEventListener('click', () => openProject(item.id));

      const menu = document.createElement('details');
      menu.className = 'project-card-menu';
      const summary = document.createElement('summary');
      summary.setAttribute('aria-label', `خيارات ${item.name}`);
      summary.textContent = '⌄';
      const actions = document.createElement('div');
      actions.className = 'project-card-actions';
      [
        ['open', 'فتح المشروع'],
        ['rename', 'إعادة تسمية'],
        ['delete', 'حذف المشروع']
      ].forEach(([action, label]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.projectAction = action;
        button.textContent = label;
        button.addEventListener('click', () => {
          menu.open = false;
          if (action === 'open') openProject(item.id);
          if (action === 'rename') openNameDialog('rename', item);
          if (action === 'delete') deleteProject(item.id);
        });
        actions.append(button);
      });
      menu.append(summary, actions);
      card.append(openButton, menu);
      list.append(card);
    });
  }

  function showPage(page) {
    const landing = page === 'landing';
    const library = page === 'projects';
    $('#landing-view').hidden = !landing;
    $('#landing-view').classList.toggle('is-hidden', !landing);
    $('#projects-view').hidden = !library;
    $('#projects-view').classList.toggle('is-hidden', !library);
    $('#editor-topbar').hidden = page !== 'editor';
    $('#editor-topbar').classList.toggle('is-hidden', page !== 'editor');
    $('#editor-view').hidden = page !== 'editor';
    $('#editor-view').classList.toggle('is-hidden', page !== 'editor');
    if (library) renderProjectList();
  }

  function openProject(projectId) {
    const item = projects.find((project) => project.id === projectId);
    if (!item) {
      showError('لم يتم العثور على المشروع المطلوب.');
      return;
    }
    const previousActiveId = activeProjectId;
    activeProjectId = item.id;
    if (!saveLibrary()) {
      activeProjectId = previousActiveId;
      return;
    }
    try {
      window.SketchLime.restoreProject(item.project);
      showPage('editor');
    } catch (error) {
      activeProjectId = previousActiveId;
      saveLibrary();
      showError(error.message);
    }
  }

  function openNameDialog(mode, item) {
    nameDialogMode = mode;
    renameTargetId = item ? item.id : null;
    $('#project-name-dialog-title').textContent = mode === 'create' ? 'مشروع جديد' : 'إعادة تسمية المشروع';
    $('#project-name-input').value = item ? item.name : 'مشروعي الجديد';
    $('#submit-project-name').textContent = mode === 'create' ? 'إنشاء المشروع' : 'حفظ الاسم';
    $('#project-name-dialog').showModal();
    $('#project-name-input').focus();
    $('#project-name-input').select();
  }

  function createProject(name) {
    const previousActiveId = activeProjectId;
    const project = window.SketchLime.createProjectState(name);
    const item = { id: makeId(), name, updatedAt: Date.now(), project };
    projects.push(item);
    activeProjectId = item.id;
    if (!saveLibrary()) {
      projects = projects.filter((projectItem) => projectItem.id !== item.id);
      activeProjectId = previousActiveId;
      return;
    }
    try {
      window.SketchLime.restoreProject(project);
      $('#project-name-dialog').close();
      showPage('editor');
    } catch (error) {
      projects = projects.filter((projectItem) => projectItem.id !== item.id);
      activeProjectId = previousActiveId;
      saveLibrary();
      showError(error.message);
    }
  }

  function renameProject(projectId, name) {
    const item = projects.find((project) => project.id === projectId);
    if (!item) return;
    const previous = clone(item);
    const previousName = item.name;
    item.name = name;
    item.project.projectName = name;
    if (item.project.appLabel === previousName) item.project.appLabel = name;
    item.updatedAt = Date.now();
    if (!saveLibrary()) {
      Object.assign(item, previous);
      return;
    }
    if (item.id === activeProjectId) {
      try {
        window.SketchLime.restoreProject(item.project);
      } catch (error) {
        Object.assign(item, previous);
        saveLibrary();
        showError(error.message);
        return;
      }
    }
    $('#project-name-dialog').close();
    renderProjectList();
  }

  function deleteProject(projectId) {
    const item = projects.find((project) => project.id === projectId);
    if (!item || !window.confirm(`هل تريد حذف المشروع «${item.name}» من هذا الجهاز؟`)) return;
    const previousProjects = projects;
    const previousActiveId = activeProjectId;
    const wasActive = activeProjectId === item.id;
    projects = projects.filter((project) => project.id !== item.id);
    if (wasActive) activeProjectId = projects[0] ? projects[0].id : null;
    if (!saveLibrary()) {
      projects = previousProjects;
      activeProjectId = previousActiveId;
      return;
    }

    try {
      if (wasActive && activeProjectId) {
        const nextProject = projects.find((project) => project.id === activeProjectId);
        window.SketchLime.restoreProject(nextProject.project);
      } else if (wasActive && !window.SketchLime.clearSavedProject()) {
        throw new Error('تعذر حذف المشروع المحفوظ من هذا الجهاز.');
      }
      renderProjectList();
    } catch (error) {
      projects = previousProjects;
      activeProjectId = previousActiveId;
      saveLibrary();
      showError(error.message);
    }
  }

  function importFromCloud(project) {
    const previousActiveId = activeProjectId;
    activeProjectId = null;
    try {
      window.SketchLime.restoreProject(project);
      const restored = window.SketchLime.getState();
      const baseName = restored.projectName.trim() || 'مشروع مستعاد';
      const item = {
        id: makeId(),
        name: `${baseName} · نسخة سحابية`,
        updatedAt: Date.now(),
        project: restored
      };
      projects.push(item);
      activeProjectId = item.id;
      if (!saveLibrary()) {
        projects = projects.filter((projectItem) => projectItem.id !== item.id);
        activeProjectId = previousActiveId;
        if (previousActiveId) {
          const previous = projects.find((projectItem) => projectItem.id === previousActiveId);
          if (previous) window.SketchLime.restoreProject(previous.project);
        } else {
          window.SketchLime.clearSavedProject();
        }
        throw new Error('تعذر إضافة النسخة المستعادة إلى مكتبة المشاريع.');
      }
      renderProjectList();
      showPage('editor');
    } catch (error) {
      activeProjectId = previousActiveId;
      throw error;
    }
  }

  window.addEventListener('sketchlime:project-saved', (event) => {
    const item = projects.find((project) => project.id === activeProjectId);
    if (!item) return;
    item.project = clone(event.detail);
    item.name = item.project.projectName || item.name;
    item.updatedAt = Date.now();
    saveLibrary();
    renderProjectList();
  });

  window.SketchLimeProjects = {
    hasActiveProject: () => Boolean(projects.some((project) => project.id === activeProjectId)),
    showProjects: () => showPage('projects'),
    importFromCloud
  };

  document.querySelectorAll('[data-create-project]').forEach((button) => {
    button.addEventListener('click', () => openNameDialog('create'));
  });
  $('#start-building').addEventListener('click', () => showPage('projects'));
  $('#view-projects').addEventListener('click', () => showPage('projects'));
  $('#landing-projects-cta').addEventListener('click', () => showPage('projects'));
  $('#back-to-home').addEventListener('click', () => showPage('landing'));
  $('#back-to-projects').addEventListener('click', () => {
    window.SketchLime.saveProject();
    showPage('projects');
  });
  $('#project-search').addEventListener('input', renderProjectList);
  $('#project-sort').addEventListener('change', renderProjectList);
  $('#clear-project-search').addEventListener('click', () => {
    $('#project-search').value = '';
    renderProjectList();
    $('#project-search').focus();
  });
  $('#project-name-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('#project-name-input').value.trim();
    if (!name) return;
    if (nameDialogMode === 'create') createProject(name);
    else renameProject(renameTargetId, name);
  });
  $('#close-project-name-dialog').addEventListener('click', () => $('#project-name-dialog').close());
  $('#cancel-project-name').addEventListener('click', () => $('#project-name-dialog').close());

  const hadLibrary = loadLibrary();
  if (projects.length && (!activeProjectId || !projects.some((project) => project.id === activeProjectId))) {
    activeProjectId = projects[0].id;
    try {
      window.SketchLime.restoreProject(projects[0].project);
      saveLibrary();
    } catch (error) {
      showError(error.message);
    }
  } else if (projects.length && !window.SketchLime.hasSavedProjectOnLoad) {
    const activeProject = projects.find((project) => project.id === activeProjectId);
    if (activeProject) window.SketchLime.restoreProject(activeProject.project);
  } else if (!hadLibrary && !projects.length) {
    activeProjectId = null;
  }
  renderProjectList();
  showPage('landing');
})();
