package com.example.momentra.ui.global

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.R
import com.example.momentra.ui.theme.PlusJakartaSans

enum class GlobalV11Chrome { Splash, AuthLogo, Titled, Group }

enum class GlobalV11Btn { Primary, Secondary, Ghost, Danger }

@Composable
fun GlobalV11PrimaryButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    kind: GlobalV11Btn = GlobalV11Btn.Primary,
    icon: String? = v11ButtonIcon(label),
) {
    val shape = RoundedCornerShape(12.dp)
    val bg = when (kind) {
        GlobalV11Btn.Primary -> if (enabled) GlobalV11Tokens.Gold else GlobalV11Tokens.Gold.copy(alpha = 0.4f)
        GlobalV11Btn.Secondary -> GlobalV11Tokens.SecondaryBtn
        GlobalV11Btn.Ghost -> Color.Transparent
        GlobalV11Btn.Danger -> GlobalV11Tokens.Danger
    }
    val fg = when (kind) {
        GlobalV11Btn.Primary -> GlobalV11Tokens.Ink
        GlobalV11Btn.Ghost -> GlobalV11Tokens.Light
        GlobalV11Btn.Danger -> GlobalV11Tokens.DangerInk
        else -> Color(0xFFE5EDF8)
    }
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(bg)
            .then(
                if (kind == GlobalV11Btn.Secondary) Modifier.border(1.dp, GlobalV11Tokens.SecondaryBorder, shape)
                else Modifier,
            )
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 13.dp, vertical = 13.dp)
            .semantics { contentDescription = label },
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            GlobalV11Glyph(icon, color = fg, size = 16.dp)
            Spacer(Modifier.width(8.dp))
        }
        Text(label, color = fg, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 13.sp, textAlign = TextAlign.Center)
    }
}

@Composable
fun GlobalV11Field(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    password: Boolean = false,
    keyboardType: KeyboardType = KeyboardType.Text,
    error: String? = null,
) {
    val shape = RoundedCornerShape(12.dp)
    Column(modifier.fillMaxWidth()) {
        Text(label, color = Color(0xFFDFEAF7), fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
        Spacer(Modifier.height(6.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(46.dp)
                .clip(shape)
                .background(GlobalV11Tokens.FieldBg)
                .border(1.dp, if (error != null) Color(0xFFE48898) else GlobalV11Tokens.FieldBorder, shape)
                .padding(horizontal = 12.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = true,
                visualTransformation = if (password) PasswordVisualTransformation() else VisualTransformation.None,
                keyboardOptions = KeyboardOptions(keyboardType = keyboardType),
                cursorBrush = SolidColor(GlobalV11Tokens.Gold),
                textStyle = TextStyle(color = Color(0xFFEDF6FF), fontFamily = PlusJakartaSans, fontSize = 14.sp),
                modifier = Modifier.fillMaxWidth().semantics { contentDescription = label },
                decorationBox = { inner ->
                    if (value.isEmpty() && placeholder.isNotEmpty()) {
                        Text(placeholder, color = Color(0xFF8096AA), fontFamily = PlusJakartaSans, fontSize = 14.sp)
                    }
                    inner()
                },
            )
        }
        if (!error.isNullOrBlank()) {
            Text(error, color = GlobalV11Tokens.Error, fontFamily = PlusJakartaSans, fontSize = 11.sp, modifier = Modifier.padding(top = 4.dp))
        }
    }
}

@Composable
fun GlobalV11SelectRow(label: String, value: String, options: List<String>, onSelect: (String) -> Unit) {
    Column(Modifier.fillMaxWidth()) {
        Text(label, color = Color(0xFFDFEAF7), fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
        Spacer(Modifier.height(6.dp))
        options.chunked(2).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { opt ->
                    val on = opt == value
                    Text(
                        opt,
                        color = if (on) GlobalV11Tokens.Ink else GlobalV11Tokens.Text,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (on) GlobalV11Tokens.Gold else GlobalV11Tokens.Card)
                            .clickable { onSelect(opt) }
                            .padding(horizontal = 10.dp, vertical = 12.dp)
                            .semantics { contentDescription = "$label $opt" },
                    )
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
fun GlobalV11Heading(title: String, sub: String, onSettings: (() -> Unit)? = null) {
    Row(Modifier.fillMaxWidth().padding(bottom = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(sub.uppercase(), color = GlobalV11Tokens.Gold, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 10.sp, letterSpacing = 1.25.sp)
            Text(title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 28.sp)
        }
        if (onSettings != null) {
            Box(
                Modifier.size(37.dp).clip(RoundedCornerShape(10.dp)).clickable(onClick = onSettings)
                    .semantics { contentDescription = "Settings" },
                contentAlignment = Alignment.Center,
            ) { Text("⚙", color = Color(0xFFE0EAFA), fontSize = 16.sp) }
        }
    }
}

@Composable
fun GlobalV11Hero(art: String, kicker: String, title: String, copy: String, dark: Boolean = false) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(21.dp))
            .background(if (dark) GlobalV11Tokens.HeroDarkBrush else GlobalV11Tokens.HeroBrush)
            .border(1.dp, Color(0xFFE9AB64), RoundedCornerShape(21.dp))
            .padding(18.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(kicker.uppercase(), color = if (dark) GlobalV11Tokens.Light else Color(0xFF674020), fontFamily = PlusJakartaSans, fontWeight = FontWeight.ExtraBold, fontSize = 10.sp)
            Text(title, color = if (dark) GlobalV11Tokens.Text else Color(0xFF3B220F), fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 26.sp, modifier = Modifier.padding(top = 6.dp))
            Text(copy, color = if (dark) GlobalV11Tokens.Muted else Color(0xFF3B220F).copy(alpha = 0.86f), fontFamily = PlusJakartaSans, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp))
        }
        GlobalV11Art(art, size = 122.dp)
    }
}

@Composable
fun GlobalV11AuthTitle(art: String, title: String, copy: String) {
    Box(
        Modifier
            .fillMaxWidth()
            .height(133.dp)
            .clip(RoundedCornerShape(22.dp))
            .background(GlobalV11Tokens.AuthIllustrationBrush)
            .border(1.dp, Color(0xFF684832), RoundedCornerShape(22.dp)),
        contentAlignment = Alignment.Center,
    ) { GlobalV11Art(art, size = 145.dp) }
    Spacer(Modifier.height(12.dp))
    Text(title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 29.sp)
    Text(copy, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp, bottom = 12.dp))
}

@Composable
fun GlobalV11Centered(art: String, title: String, copy: String, actions: @Composable () -> Unit) {
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier
                .fillMaxWidth()
                .height(164.dp)
                .clip(RoundedCornerShape(22.dp))
                .background(GlobalV11Tokens.ArtStageBrush)
                .border(1.dp, Color(0xFF694D35), RoundedCornerShape(22.dp)),
            contentAlignment = Alignment.Center,
        ) { GlobalV11Art(art, size = 164.dp) }
        Spacer(Modifier.height(12.dp))
        Text(title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 26.sp, textAlign = TextAlign.Center)
        Text(copy, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp).widthIn(max = 320.dp))
        Column(Modifier.fillMaxWidth().padding(top = 15.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { actions() }
    }
}

@Composable
fun GlobalV11Notice(type: String, title: String, copy: String, dismissible: Boolean = false, onDismiss: (() -> Unit)? = null) {
    val bg: Color
    val border: Color
    val fg: Color
    when (type) {
        "warn" -> { bg = Color(0xFF3D3030); border = Color(0xFF9F6D43); fg = Color(0xFFFFDDAD) }
        "error" -> { bg = Color(0xFF3E2535); border = Color(0xFF925360); fg = Color(0xFFFFC5CE) }
        "purple" -> { bg = Color(0xFF392A22); border = Color(0xFFA96A36); fg = Color(0xFFFFDFB2) }
        else -> { bg = Color(0xFF1A3445); border = Color(0xFF3D617F); fg = Color(0xFFD1EAFF) }
    }
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(15.dp)).background(bg).border(1.dp, border, RoundedCornerShape(15.dp)).padding(12.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text("i", color = fg, fontWeight = FontWeight.Bold)
        Column(Modifier.weight(1f)) {
            Text(title, color = fg, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text(copy, color = fg.copy(alpha = 0.88f), fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.padding(top = 3.dp))
        }
        if (dismissible) {
            Text("×", color = fg, modifier = Modifier.clickable { onDismiss?.invoke() }.semantics { contentDescription = "Dismiss" })
        }
    }
}

@Composable
fun GlobalV11ListRow(title: String, desc: String?, tone: String = "brand", icon: String = v11IconForTitle(title), onClick: () -> Unit) {
    val shell = when (tone) {
        "red" -> Color(0xFF522B3A)
        "cyan" -> Color(0xFF1B4054)
        "mint" -> Color(0xFF1B3A34)
        else -> GlobalV11Tokens.IconShell
    }
    val ink = when (tone) {
        "mint" -> GlobalV11Tokens.MintSoft
        else -> GlobalV11Tokens.IconShellInk
    }
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(12.dp).semantics { contentDescription = title },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.size(39.dp).clip(RoundedCornerShape(12.dp)).background(shell), contentAlignment = Alignment.Center) {
            GlobalV11Glyph(icon, color = ink, size = 20.dp)
        }
        Column(Modifier.weight(1f)) {
            Text(title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            if (!desc.isNullOrBlank()) Text(desc, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
        Text("›", color = Color(0xFF8FAAC3), fontSize = 16.sp)
    }
}

@Composable
fun GlobalV11RowList(content: @Composable () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(GlobalV11Tokens.RowList)
            .border(1.dp, GlobalV11Tokens.RowBorder, RoundedCornerShape(16.dp)),
    ) { content() }
}

@Composable
fun GlobalV11ToggleRow(title: String, desc: String, checked: Boolean, icon: String = v11IconForTitle(title, toggle = true), onToggle: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onToggle).padding(12.dp).semantics { contentDescription = title },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.size(39.dp).clip(RoundedCornerShape(12.dp)).background(GlobalV11Tokens.IconShell), contentAlignment = Alignment.Center) {
            GlobalV11Glyph(icon, color = GlobalV11Tokens.IconShellInk, size = 20.dp)
        }
        Column(Modifier.weight(1f)) {
            Text(title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
            Text(desc, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
        Box(
            Modifier
                .width(43.dp)
                .height(25.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(if (checked) GlobalV11Tokens.Gold else Color(0xFF405166))
                .padding(3.dp),
            contentAlignment = if (checked) Alignment.CenterEnd else Alignment.CenterStart,
        ) {
            Box(Modifier.size(19.dp).clip(CircleShape).background(if (checked) Color(0xFF412811) else Color(0xFFD1DBE4)))
        }
    }
}

@Composable
fun GlobalV11Stepper(count: Int, done: Int) {
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
        repeat(count) { i ->
            Box(
                Modifier
                    .weight(1f)
                    .height(4.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .background(if (i < done) GlobalV11Tokens.Gold else Color(0xFF33475D)),
            )
        }
    }
}

@Composable
fun GlobalV11Skeleton() {
    val t = rememberInfiniteTransition(label = "sk")
    val shift by t.animateFloat(
        0f, 1f,
        infiniteRepeatable(tween(1500, easing = LinearEasing), RepeatMode.Restart),
        label = "shift",
    )
    val c1 = Color(0xFF1A2B3F)
    val c2 = Color(0xFF263E54)
    val bg = androidx.compose.ui.graphics.Brush.horizontalGradient(
        listOf(c1, c2, c1),
        startX = shift * 400f,
        endX = shift * 400f + 400f,
    )
    Column(Modifier.fillMaxWidth()) {
        Box(Modifier.fillMaxWidth(0.56f).height(12.dp).clip(RoundedCornerShape(10.dp)).background(bg))
        Spacer(Modifier.height(12.dp))
        Box(Modifier.fillMaxWidth().height(140.dp).clip(RoundedCornerShape(20.dp)).background(bg))
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
            repeat(2) { Box(Modifier.weight(1f).height(94.dp).clip(RoundedCornerShape(16.dp)).background(bg)) }
        }
        Spacer(Modifier.height(9.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
            repeat(2) { Box(Modifier.weight(1f).height(94.dp).clip(RoundedCornerShape(16.dp)).background(bg)) }
        }
    }
}

@Composable
fun GlobalV11Spinner() {
    CircularProgressIndicator(
        modifier = Modifier.size(34.dp),
        color = GlobalV11Tokens.Gold,
        trackColor = Color(0xFF34516A),
        strokeWidth = 3.dp,
    )
}

@Composable
fun GlobalV11Progress(fraction: Float, label: String) {
    Column(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(label, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            Text("Demo progress", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
        Box(Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(10.dp)).background(Color(0xFF2C4156))) {
            Box(Modifier.fillMaxWidth(fraction.coerceIn(0f, 1f)).height(8.dp).background(GlobalV11Tokens.Gold))
        }
    }
}

@Composable
fun GlobalV11ToastHost(spec: GlobalV11ToastSpec?, onAction: () -> Unit, onDismiss: () -> Unit, noNav: Boolean) {
    if (spec == null) return
    val tone = spec.id
    val bg: Color
    val border: Color
    val fg: Color
    when {
        tone in listOf("error", "validation", "session") -> { bg = Color(0xFF392535); border = Color(0xFFB56578); fg = Color(0xFFFFD5DD) }
        tone in listOf("warn", "warning", "partial", "permission", "duplicate", "access") -> { bg = Color(0xFF3C302A); border = Color(0xFFA87848); fg = Color(0xFFFFE0B8) }
        else -> { bg = Color(0xFF1A3044); border = Color(0xFF567C9C); fg = Color(0xFFD4EAFF) }
    }
    Box(Modifier.fillMaxSize().padding(start = 12.dp, end = 12.dp, bottom = if (noNav) 12.dp else 85.dp), contentAlignment = Alignment.BottomCenter) {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(bg).border(1.dp, border, RoundedCornerShape(14.dp)).padding(12.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text("•", color = fg)
            Column(Modifier.weight(1f)) {
                Text(spec.title, color = fg, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                Text(spec.copy, color = fg.copy(alpha = 0.9f), fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
            if (spec.action != null) {
                Text(spec.action, color = fg, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 12.sp, modifier = Modifier.clickable(onClick = onAction))
            }
            Text("×", color = fg, modifier = Modifier.clickable(onClick = onDismiss).semantics { contentDescription = "Dismiss toast" })
        }
    }
}

@Composable
fun GlobalV11Sheet(title: String, onClose: () -> Unit, content: @Composable () -> Unit) {
    Box(Modifier.fillMaxSize().background(GlobalV11Tokens.Overlay).clickable(onClick = onClose), contentAlignment = Alignment.BottomCenter) {
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                .background(GlobalV11Tokens.Sheet)
                .border(1.dp, Color(0xFF344B63), RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                .clickable(enabled = false) {}
                .padding(16.dp)
                .padding(bottom = 48.dp),
        ) {
            Box(Modifier.align(Alignment.CenterHorizontally).width(36.dp).height(4.dp).clip(RoundedCornerShape(5.dp)).background(Color(0xFF70869B)))
            Spacer(Modifier.height(12.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                Text("×", color = GlobalV11Tokens.Text, fontSize = 22.sp, modifier = Modifier.clickable(onClick = onClose).semantics { contentDescription = "Close sheet" })
            }
            Spacer(Modifier.height(12.dp))
            content()
        }
    }
}

@Composable
fun GlobalV11AuthHeader(showBack: Boolean, onBack: () -> Unit, gallery: Boolean, onGallery: (() -> Unit)?) {
    Row(Modifier.fillMaxWidth().height(44.dp), verticalAlignment = Alignment.CenterVertically) {
        if (showBack) {
            Box(Modifier.size(37.dp).clickable(onClick = onBack).semantics { contentDescription = "Back" }, contentAlignment = Alignment.Center) {
                Text("‹", color = Color(0xFFE0EAFA), fontSize = 22.sp)
            }
        } else {
            Spacer(Modifier.width(37.dp))
        }
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            Image(
                painter = painterResource(R.drawable.momentra_logo),
                contentDescription = "Momentra",
                contentScale = ContentScale.Fit,
                modifier = Modifier.height(44.dp).widthIn(max = 112.dp),
            )
        }
        if (gallery && onGallery != null) {
            Text(
                "Screens",
                color = GlobalV11Tokens.Light,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 11.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(GlobalV11Tokens.GalleryBtn)
                    .border(1.dp, GlobalV11Tokens.GalleryBorder, RoundedCornerShape(10.dp))
                    .clickable(onClick = onGallery)
                    .padding(horizontal = 9.dp, vertical = 7.dp),
            )
        } else {
            Spacer(Modifier.width(37.dp))
        }
    }
}

@Composable
fun GlobalV11TitledHeader(title: String, onBack: () -> Unit, gallery: Boolean, onGallery: (() -> Unit)?) {
    Row(Modifier.fillMaxWidth().height(44.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(37.dp).clickable(onClick = onBack).semantics { contentDescription = "Back" }, contentAlignment = Alignment.Center) {
            Text("‹", color = Color(0xFFE0EAFA), fontSize = 22.sp)
        }
        Text(title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 15.sp, modifier = Modifier.weight(1f), textAlign = TextAlign.Center)
        if (gallery && onGallery != null) {
            Text(
                "Screens",
                color = GlobalV11Tokens.Light,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 11.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(GlobalV11Tokens.GalleryBtn)
                    .clickable(onClick = onGallery)
                    .padding(horizontal = 9.dp, vertical = 7.dp),
            )
        } else Spacer(Modifier.width(37.dp))
    }
}

@Composable
fun GlobalV11GroupHeader(
    family: String?,
    title: String,
    onInvite: () -> Unit,
    onAdd: () -> Unit,
    onProfile: () -> Unit,
    onContext: (String) -> Unit,
    context: String = "Group",
) {
    Column(Modifier.fillMaxWidth().background(GlobalV11Tokens.PhoneBg).padding(horizontal = 4.dp)) {
        Box(Modifier.fillMaxWidth().height(44.dp)) {
            Image(
                painter = painterResource(R.drawable.momentra_logo),
                contentDescription = "Momentra",
                contentScale = ContentScale.Fit,
                modifier = Modifier.align(Alignment.Center).height(44.dp).widthIn(max = 112.dp),
            )
            Box(Modifier.align(Alignment.CenterStart).size(37.dp).clickable(onClick = onInvite).semantics { contentDescription = "Join or invite" }, contentAlignment = Alignment.Center) {
                GlobalV11Glyph("qr", color = Color(0xFFE0EAFA), size = 18.dp)
            }
            Row(Modifier.align(Alignment.CenterEnd), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(37.dp).clickable(onClick = onAdd).semantics { contentDescription = "New Moment" }, contentAlignment = Alignment.Center) {
                    GlobalV11Glyph("add", color = Color(0xFFE0EAFA), size = 18.dp)
                }
                Box(Modifier.size(37.dp).clickable(onClick = onProfile).semantics { contentDescription = "App settings" }, contentAlignment = Alignment.Center) {
                    GlobalV11Glyph("profile", color = Color(0xFFE0EAFA), size = 18.dp)
                }
            }
        }
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0xFF142438)).padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            listOf("Personal" to GlobalV11Tokens.Personal, "Group" to GlobalV11Tokens.Group, "Business" to GlobalV11Tokens.Business).forEach { (name, fill) ->
                val on = context == name
                Box(
                    Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(if (on) fill else Color.Transparent)
                        .clickable { onContext(name) }.padding(vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(name, color = if (on) Color(0xFF251C3D) else Color(0xFFB6C6D8), fontFamily = PlusJakartaSans, fontWeight = if (on) FontWeight.Bold else FontWeight.Normal, fontSize = 13.sp)
                }
            }
        }
        Row(
            Modifier
                .fillMaxWidth()
                .padding(top = 8.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(Color(0xFF142438))
                .border(1.dp, Color(0xFF293E52), RoundedCornerShape(14.dp))
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    if (family != null) "GROUP · ${family.uppercase()}" else "GROUP · NO ACTIVE MOMENT",
                    color = Color(0xFFAFC1D2),
                    fontFamily = PlusJakartaSans,
                    fontSize = 10.sp,
                    letterSpacing = 1.sp,
                )
                Text(title, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 15.sp)
            }
            Text("⌄", color = GlobalV11Tokens.Muted)
        }
    }
}

@Composable
fun GlobalV11BottomNav(selected: String, onTab: (String) -> Unit) {
    Row(
        Modifier.fillMaxWidth().background(GlobalV11Tokens.NavBar).padding(horizontal = 2.dp, vertical = 9.dp),
        verticalAlignment = Alignment.Bottom,
    ) {
        listOf("Pulse", "Moments", "Add", "Life", "Memory").forEach { tab ->
            val on = selected == tab
            Column(
                Modifier.weight(1f).clickable { onTab(tab) }.semantics { contentDescription = if (tab == "Add") "Quick Adds" else tab },
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                if (tab == "Add") {
                    Box(
                        Modifier.size(48.dp).offset(y = (-10).dp).clip(CircleShape).background(GlobalV11Tokens.Group),
                        contentAlignment = Alignment.Center,
                    ) { Text("+", color = Color(0xFF241E36), fontSize = 22.sp, fontWeight = FontWeight.Bold) }
                } else {
                    Text(tab.take(1), color = if (on) GlobalV11Tokens.Group else Color(0xFFDCE7F4), fontSize = 16.sp)
                }
                Text(tab, color = if (on) GlobalV11Tokens.Group else Color(0xFFDCE7F4), fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
        }
    }
}

@Composable
fun GlobalV11Scroll(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Column(
        modifier
            .fillMaxSize()
            .background(GlobalV11Tokens.PhoneBg)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
    ) { content() }
}
