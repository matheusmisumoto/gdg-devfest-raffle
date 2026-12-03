//go:build darwin

package main

/*
#cgo CFLAGS: -x objective-c -mmacosx-version-min=11.0
#cgo LDFLAGS: -framework Cocoa

#import <Cocoa/Cocoa.h>
#import <dispatch/dispatch.h>

static void setMacDockIcon(const void *bytes, int length) {
	if (bytes == NULL || length <= 0) {
		return;
	}
	NSData *iconData = [NSData dataWithBytes:bytes length:length];
	dispatch_async(dispatch_get_main_queue(), ^{
		if (NSApp == nil) {
			return;
		}
		NSImage *image = [[NSImage alloc] initWithData:iconData];
		if (image != nil) {
			[NSApp setApplicationIconImage:image];
		}
	});
}
*/
import "C"
import "unsafe"

func setRuntimeAppIcon(iconBytes []byte) {
	if len(iconBytes) == 0 {
		return
	}
	C.setMacDockIcon(unsafe.Pointer(&iconBytes[0]), C.int(len(iconBytes)))
}
