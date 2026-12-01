Name:           mozzo-navigator
Version:        %{?_version}%{!?_version:1.0.0}
Release:        1%{?dist}
Summary:        Lightweight Python + GTK3 + WebKit2GTK browser for older Linux PCs
License:        GPL-3.0-or-later
URL:            https://github.com/legacy-craft/mozzo-navigator
BuildArch:      noarch

Requires:       python3
Requires:       python3-gobject
Requires:       gtk3
Requires:       webkit2gtk4.1

%description
Mozzo Navigator is a lightweight Linux web browser written in Python 3 + GTK3
+ WebKit2GTK, optimized for older PCs with limited RAM and full modern web /
AI chat compatibility, with an optional classic 1998 Netscape CSS theme.

%install
rm -rf %{buildroot}
install -d %{buildroot}%{_datadir}/%{name}
install -m 755 %{_sourcedir}/mozzo-navigator/mozzo_navigator.py %{buildroot}%{_datadir}/%{name}/mozzo_navigator.py
install -m 644 %{_sourcedir}/mozzo-navigator/navigator_90s.css %{buildroot}%{_datadir}/%{name}/navigator_90s.css
install -m 644 %{_sourcedir}/mozzo-navigator/filters.json %{buildroot}%{_datadir}/%{name}/filters.json
install -m 644 %{_sourcedir}/mozzo-navigator/mozzo-icon.svg %{buildroot}%{_datadir}/%{name}/mozzo-icon.svg

install -d %{buildroot}%{_bindir}
cat <<'EOF' > %{buildroot}%{_bindir}/%{name}
#!/bin/sh
exec python3 %{_datadir}/%{name}/mozzo_navigator.py "$@"
EOF
chmod 755 %{buildroot}%{_bindir}/%{name}

install -Dm 644 %{_sourcedir}/mozzo-navigator/mozzo-navigator.desktop %{buildroot}%{_datadir}/applications/%{name}.desktop
install -Dm 644 %{_sourcedir}/mozzo-navigator/mozzo-icon.svg %{buildroot}%{_datadir}/icons/hicolor/scalable/apps/%{name}.svg
install -Dm 644 %{_sourcedir}/mozzo-navigator/README.md %{buildroot}%{_docdir}/%{name}/README.md
if [ -f "%{_sourcedir}/LICENSE" ]; then
  install -Dm 644 %{_sourcedir}/LICENSE %{buildroot}%{_datadir}/licenses/%{name}/LICENSE
fi

%files
%{_bindir}/%{name}
%{_datadir}/%{name}/
%{_datadir}/applications/%{name}.desktop
%{_datadir}/icons/hicolor/scalable/apps/%{name}.svg
%{_docdir}/%{name}/README.md
%{_datadir}/licenses/%{name}/LICENSE

%changelog
* Tue Dec 01 2026 legacy-craft <https://github.com/legacy-craft/mozzo-navigator> - 1.0.0-1
- Initial noarch RPM package for Fedora
